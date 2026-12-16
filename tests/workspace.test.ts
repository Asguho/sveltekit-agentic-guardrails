import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { add, create, officialAddons } from "sv";
import { afterEach, expect, test } from "vite-plus/test";

import guardrails from "../src/sv.ts";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { force: true, recursive: true });
});

function project() {
  const root = mkdtempSync(join(tmpdir(), "guardrails-"));
  roots.push(root);
  const cwd = join(root, "apps/web");
  mkdirSync(cwd, { recursive: true });
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n");
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({
      scripts: { ready: "vp check && vp run -r build" },
      devDependencies: { "vite-plus": "catalog:" },
    }),
  );
  writeFileSync(
    join(root, "vite.config.ts"),
    "import { defineConfig } from 'vite-plus';\nexport default defineConfig({ lint: { plugins: ['import'] } });\n",
  );
  create({ cwd, name: "web", types: "typescript", template: "minimal" });
  const install = () =>
    add({
      cwd,
      addons: { experimental: officialAddons.experimental, guardrails },
      options: {
        experimental: { features: ["async", "remoteFunctions"] },
        "sveltekit-agentic-guardrails": {},
      },
    });
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  return { cwd, install, read };
}

test("installs after Tailwind and Drizzle, preserving auth policy and workspace checks on rerun", async () => {
  const { cwd, install, read } = project();
  const { tailwindcss, drizzle } = officialAddons;
  await add({
    cwd,
    addons: { tailwindcss, drizzle },
    options: { tailwindcss: { plugins: [] }, drizzle: { database: "sqlite", sqlite: "libsql" } },
  });
  const schema = read("apps/web/src/lib/server/db/schema.ts");
  await install();
  expect(read("apps/web/src/lib/server/db/index.ts")).toMatch(/if \(!DATABASE_URL\) \{/u);
  expect(read("apps/web/drizzle.config.ts")).toMatch(/if \(!process\.env\.DATABASE_URL\) \{/u);
  expect(read("apps/web/src/lib/server/rpc.ts")).toContain('from "$app/server"');
  const policy = 'export { query, command, form } from "./authenticated.ts";\n';
  writeFileSync(join(cwd, "src/lib/server/rpc.ts"), policy);
  await install();
  expect(read("apps/web/src/lib/server/rpc.ts")).toBe(policy);
  expect(read("apps/web/src/lib/server/db/schema.ts")).toBe(schema);
  expect(read("apps/web/vite.config.ts")).toContain("tailwindcss()");
  expect(read("apps/web/vite.config.ts")).toContain("remoteFunctions: true");
  expect(read("vite.config.ts").match(/\.\.\.guardrails\(/gu)).toHaveLength(1);
  expect(read("package.json").match(/vp run -r check/gu)).toHaveLength(1);
  expect(read("apps/web/package.json").match(/--fail-on-warnings/gu)).toHaveLength(1);
  expect(read("apps/web/package.json")).toContain('"vite-plus": "catalog:"');
  expect(read("apps/web/AGENTS.md").match(/## Architecture guardrails/gu)).toHaveLength(1);
});

test("uses the parent workspace when sv creates an app-only pnpm settings file", async () => {
  const { cwd, install, read } = project();
  writeFileSync(join(cwd, "pnpm-workspace.yaml"), "engineStrict: true\n");
  const packageName = "@asguho/sveltekit-agentic-guardrails";
  for (const [file, version] of [
    ["package.json", "file:vendor/guardrails.tgz"],
    ["apps/web/package.json", "file:../../vendor/guardrails.tgz"],
  ] as const) {
    const data = JSON.parse(read(file)) as { devDependencies?: Record<string, string> };
    data.devDependencies ??= {};
    data.devDependencies[packageName] = version;
    writeFileSync(join(cwd, "../..", file), JSON.stringify(data));
  }
  await install();
  expect(read("vite.config.ts")).toContain("apps/web");
  expect(read("apps/web/vite.config.ts")).not.toContain("guardrails(");
  expect(read("package.json")).toContain("file:vendor/guardrails.tgz");
  expect(read("apps/web/package.json")).toContain("file:../../vendor/guardrails.tgz");
  expect(read("package.json")).toContain("vp run -r check");
});
