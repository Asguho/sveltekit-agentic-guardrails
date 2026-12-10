import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { transforms } from "@sveltejs/sv-utils";
import { defineAddon, defineAddonOptions } from "sv";

import packageJson from "../package.json" with { type: "json" };
import { AGENTS_HEADING, agentsSection } from "./agents-md.ts";

type PackageJson = {
  scripts?: Record<string, string>;
  devDependencies?: Record<string, string>;
  imports?: Record<string, unknown>;
  workspaces?: unknown;
};

const PACKAGE_NAME = packageJson.name;
const PACKAGE_RANGE = `^${packageJson.version}`;
const CLI = "agentic-guardrails";
const VITE_CONFIGS = ["vite.config.ts", "vite.config.js", "vite.config.mts", "vite.config.mjs"];

const readPackageJson = (dir: string): PackageJson | undefined => {
  const file = path.join(dir, "package.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as PackageJson) : undefined;
};

const isWorkspaceRoot = (dir: string): boolean =>
  existsSync(path.join(dir, "pnpm-workspace.yaml")) ||
  readPackageJson(dir)?.workspaces !== undefined;

const findWorkspaceRoot = (dir: string, cwd: string): string => {
  if (isWorkspaceRoot(dir)) return dir;
  const parent = path.dirname(dir);
  return parent === dir ? cwd : findWorkspaceRoot(parent, cwd);
};

const toPosix = (file: string): string => file.split(path.sep).join("/");

const onlyComments = (source: string): boolean =>
  source.split("\n").every((line) => line.trim() === "" || line.trim().startsWith("//"));

const onlyCommentsAt = (file: string): boolean =>
  existsSync(file) && onlyComments(readFileSync(file, "utf8"));

const withoutLineComments = (source: string): string =>
  source
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .join("\n");

const addDevDependency = (data: PackageJson): void => {
  data.devDependencies = { ...data.devDependencies, [PACKAGE_NAME]: PACKAGE_RANGE };
};

const strictCheckScript = (script: string): string => {
  const failOnWarnings = script.includes("--fail-on-warnings")
    ? script
    : script.replace(/svelte-check[^&]*/u, (match) => `${match.trimEnd()} --fail-on-warnings`);
  return failOnWarnings.includes(CLI) ? failOnWarnings : `${failOnWarnings} && ${CLI}`;
};

const readyWithAppChecks = (script: string): string =>
  script.includes("vp run -r check")
    ? script
    : script.replace("vp check", "vp check && vp run -r check");

export default defineAddon({
  id: "sveltekit-agentic-guardrails",
  shortDescription: "remote functions, feature isolation and lint guardrails for agents",
  homepage: "https://github.com/asguho/sveltekit-agentic-guardrails",
  options: defineAddonOptions().build(),

  setup: ({ isKit, language, unsupported, dependsOn }) => {
    if (!isKit) unsupported("Requires SvelteKit");
    if (language !== "ts") unsupported("Requires TypeScript");
    dependsOn("experimental", { features: ["async", "remoteFunctions"] });
  },

  run: ({ sv, cwd, directory }) => {
    const root = findWorkspaceRoot(cwd, cwd);
    const app = toPosix(path.relative(root, cwd)) || ".";
    const rootFromApp = toPosix(path.relative(cwd, root)) || ".";
    const viteConfig =
      VITE_CONFIGS.find((name) => existsSync(path.join(root, name))) ?? "vite.config.ts";
    const libIndex = `${directory.lib}/index.ts`;
    const libIndexPath = path.join(cwd, libIndex);

    sv.devDependency(PACKAGE_NAME, PACKAGE_RANGE);

    sv.file(
      `${rootFromApp}/${viteConfig}`,
      transforms.script(({ ast, js, content }) => {
        if (content.includes(`guardrails({ app: "${app}" })`)) return false;
        js.imports.addDefault(ast, { from: `${PACKAGE_NAME}/lint`, as: "guardrails" });
        const config = js.vite.getConfig(ast);
        const lint = js.object.property(config, { name: "lint", fallback: js.object.create({}) });
        const options = js.object.property(lint, {
          name: "options",
          fallback: js.object.create({}),
        });
        js.object.overrideProperties(options, { typeAware: true, typeCheck: true });
        const overrides = js.object.property(lint, {
          name: "overrides",
          fallback: js.array.create(),
        });
        js.array.append(
          overrides,
          js.common.createSpread(js.common.parseExpression(`guardrails({ app: "${app}" })`)),
        );
      }),
    );

    sv.file(
      "package.json",
      transforms.json<PackageJson>(({ data }) => {
        if (data.scripts?.check !== undefined) {
          data.scripts.check = strictCheckScript(data.scripts.check);
        }
        if (data.imports !== undefined && onlyCommentsAt(libIndexPath)) {
          const { "#lib": _removed, ...imports } = data.imports;
          data.imports = imports;
        }
      }),
    );

    if (root !== cwd) {
      sv.file(
        `${rootFromApp}/package.json`,
        transforms.json<PackageJson>(({ data }) => {
          addDevDependency(data);
          if (data.scripts?.ready !== undefined)
            data.scripts.ready = readyWithAppChecks(data.scripts.ready);
        }),
      );
    }

    if (onlyCommentsAt(libIndexPath)) sv.removeFile(libIndex);

    sv.file(
      `${directory.lib}/server/rpc.ts`,
      () => 'export { command, form, prerender, query } from "$app/server";\n',
    );
    sv.file(`${directory.src}/app.d.ts`, withoutLineComments);

    sv.file("AGENTS.md", (content) =>
      content.includes(AGENTS_HEADING)
        ? false
        : [content.trimEnd(), agentsSection].filter(Boolean).join("\n\n"),
    );
    sv.file("CLAUDE.md", (content) =>
      content.includes("@AGENTS.md")
        ? false
        : [content.trimEnd(), "@AGENTS.md\n"].filter(Boolean).join("\n\n"),
    );
  },

  nextSteps: () => [
    "Install the new dependencies: vp install",
    "Run the static checks from the repository root: vp check",
    "Run svelte-check and the .svelte markup checks in the app: vp run check",
  ],
});
