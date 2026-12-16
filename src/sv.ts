import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { parse, svelteConfig, transforms } from "@sveltejs/sv-utils";
import { defineAddon, defineAddonOptions } from "sv";

import packageJson from "../package.json" with { type: "json" };
import { rpcTemplate } from "./rpc-template.ts";
import { AGENTS_HEADING, agentsSection } from "./agents-md.ts";

type PackageJson = {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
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

const isWorkspaceRoot = (dir: string): boolean => {
  if (readPackageJson(dir)?.workspaces !== undefined) return true;
  const file = path.join(dir, "pnpm-workspace.yaml");
  return (
    existsSync(file) && parse.yaml(readFileSync(file, "utf8")).data.get("packages") !== undefined
  );
};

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

const APP_D_TS_TEMPLATE_COMMENTS = new Set([
  "// See https://svelte.dev/docs/kit/types#app.d.ts",
  "// for information about these interfaces",
  "// interface Error {}",
  "// interface Locals {}",
  "// interface PageData {}",
  "// interface PageState {}",
  "// interface Platform {}",
]);

const withoutTemplateComments = (source: string): string =>
  source
    .split("\n")
    .filter((line) => !APP_D_TS_TEMPLATE_COMMENTS.has(line.trim()))
    .join("\n");

const legacyRpc =
  /^export\s*\{\s*command,\s*form,\s*prerender,\s*query\s*\}\s*from\s*["']\$app\/server["'];?$/u;

const RUNES_OUTSIDE_NODE_MODULES =
  "({ filename }) => filename.split(/[/\\\\]/).includes('node_modules') ? undefined : true";

const braceDrizzleChecks = transforms.script(({ ast, js }) => {
  let changed = false;
  const databaseUrl = js.common.parseExpression("DATABASE_URL");
  for (const statement of ast.body) {
    if (
      statement.type !== "IfStatement" ||
      statement.consequent.type !== "ThrowStatement" ||
      !js.common.contains(statement.test, databaseUrl)
    )
      continue;
    const block = js.common.createBlockStatement();
    block.body.push(statement.consequent);
    statement.consequent = block;
    changed = true;
  }
  if (!changed) return false;
});

const addDevDependency = (data: PackageJson): void => {
  data.devDependencies ??= {};
  data.devDependencies[PACKAGE_NAME] ??= PACKAGE_RANGE;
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

  setup: ({ isKit, language, unsupported, dependsOn, runsAfter }) => {
    if (!isKit) unsupported("Requires SvelteKit");
    if (language !== "ts") unsupported("Requires TypeScript");
    dependsOn("experimental", { features: ["async", "remoteFunctions"] });
    runsAfter("tailwindcss");
    runsAfter("drizzle");
  },

  run: ({ sv, cwd, directory }) => {
    const root = findWorkspaceRoot(cwd, cwd);
    const app = toPosix(path.relative(root, cwd)) || ".";
    const rootFromApp = toPosix(path.relative(cwd, root)) || ".";
    const viteConfig =
      VITE_CONFIGS.find((name) => existsSync(path.join(root, name))) ?? "vite.config.ts";
    const libIndex = `${directory.lib}/index.ts`;
    const libIndexPath = path.join(cwd, libIndex);

    const appPackage = readPackageJson(cwd);
    if (!appPackage?.dependencies?.zod && !appPackage?.devDependencies?.zod) {
      sv.dependency("zod", "^4.0.0");
    }
    if (appPackage?.devDependencies?.[PACKAGE_NAME] === undefined) {
      sv.devDependency(PACKAGE_NAME, PACKAGE_RANGE);
    }
    const vitePlus = readPackageJson(root)?.devDependencies?.["vite-plus"];
    if (
      vitePlus &&
      !appPackage?.devDependencies?.["vite-plus"] &&
      !appPackage?.dependencies?.["vite-plus"]
    ) {
      sv.devDependency("vite-plus", vitePlus);
    }

    sv.file(
      `${rootFromApp}/${viteConfig}`,
      transforms.script(({ ast, js }) => {
        const preset = js.common.parseExpression(`guardrails({ app: ${JSON.stringify(app)} })`);
        if (js.common.contains(ast, preset)) return false;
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
        js.array.append(overrides, js.common.createSpread(preset));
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

    svelteConfig.edit({ sv, cwd }, ({ js, property }) => {
      const compilerOptions = property("compilerOptions", { fallback: js.object.create({}) });
      const runes = js.object.findProperty(compilerOptions, { name: "runes" });
      if (runes !== undefined && !(runes.value.type === "Literal" && runes.value.value === false)) {
        return false;
      }
      js.object.overrideProperties(compilerOptions, {
        runes: js.common.parseExpression(RUNES_OUTSIDE_NODE_MODULES),
      });
    });

    if (
      !appPackage?.dependencies?.["@standard-schema/spec"] &&
      !appPackage?.devDependencies?.["@standard-schema/spec"]
    ) {
      sv.devDependency("@standard-schema/spec", "^1.1.0");
    }
    sv.file(`${directory.lib}/server/rpc.ts`, (content) =>
      content.trim() === "" || legacyRpc.test(content.trim()) ? rpcTemplate : false,
    );
    sv.file(`${directory.src}/app.d.ts`, withoutTemplateComments);

    for (const file of ["drizzle.config.ts", `${directory.lib}/server/db/index.ts`]) {
      if (existsSync(path.join(cwd, file))) sv.file(file, braceDrizzleChecks);
    }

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

  nextSteps: ({ cwd, directory }) => {
    const steps = [
      "Run vp install to install the new dependencies.",
      "Run vp run check in the app and vp check at the workspace root.",
    ];
    if (
      !existsSync(path.join(cwd, directory.lib, "features/auth/server/cookies.ts")) &&
      !existsSync(path.join(cwd, directory.lib, "server/auth/session.ts"))
    ) {
      steps.unshift(
        "With Tailwind and Drizzle installed, add passwordless sign-in with npx sv add @asguho/passwordless-auth",
      );
    }
    return steps;
  },
});
