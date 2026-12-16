import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { add, create } from "sv";
import { afterEach, expect, test } from "vite-plus/test";

import guardrails from "../src/sv.ts";

const apps: string[] = [];

const createApp = (): string => {
  const cwd = mkdtempSync(path.join(tmpdir(), "guardrails-sv-"));
  apps.push(cwd);
  create({ cwd, name: "app", template: "minimal", types: "typescript" });
  return cwd;
};

const install = async (cwd: string): Promise<void> => {
  const { status } = await add({
    cwd,
    addons: { guardrails },
    options: { [guardrails.id]: {} },
    packageManager: "pnpm",
  });
  expect(status).toEqual({ [guardrails.id]: "success" });
};

const read = (cwd: string, file: string): string => readFileSync(path.join(cwd, file), "utf8");

afterEach(() => {
  for (const cwd of apps.splice(0)) rmSync(cwd, { recursive: true, force: true });
});

test("creates the rpc façade on a fresh install", async () => {
  const cwd = createApp();
  await install(cwd);
  const rpc = read(cwd, "src/lib/server/rpc.ts");
  expect(rpc).toContain("run(data, getRequestEvent())");
  expect(rpc).toContain("run(data, { ...getRequestEvent(), issue })");
  expect(read(cwd, "package.json")).toContain("@standard-schema/spec");
  const guide = read(cwd, "AGENTS.md");
  expect(guide).toContain("Start in the feature");
  expect(guide).toContain("Let unexpected database failures propagate");
  expect(guide).toContain("#lib/server/<capability>/index.ts");
  expect(guide).toContain("#lib/server/db/index.ts");
});

test("keeps an application-owned rpc façade on reinstall", async () => {
  const cwd = createApp();
  await install(cwd);
  const owned = 'export { requireUser } from "./auth.ts";\n';
  writeFileSync(path.join(cwd, "src/lib/server/rpc.ts"), owned);
  await install(cwd);
  expect(read(cwd, "src/lib/server/rpc.ts")).toBe(owned);
});

test("removes only the template's own app.d.ts comments", async () => {
  const cwd = createApp();
  const appTypes = path.join(cwd, "src/app.d.ts");
  writeFileSync(
    appTypes,
    `/// <reference types="vite/client" />\n// Copyright Example Corp\n${readFileSync(appTypes, "utf8")}`,
  );
  await install(cwd);
  const result = read(cwd, "src/app.d.ts");
  expect(result).toContain('/// <reference types="vite/client" />');
  expect(result).toContain("// Copyright Example Corp");
  expect(result).not.toContain("// interface Locals {}");
  expect(result).not.toContain("// See https://svelte.dev/docs/kit/types#app.d.ts");
});

test.each([
  ["missing", (config: string) => config.replace(/compilerOptions: \{[\s\S]*?\n\t\t\t\},\n/u, "")],
  ["disabled", (config: string) => config.replace(/runes: \([\s\S]*?: true/u, "runes: false")],
])("forces runes mode outside node_modules when it is %s", async (_case, edit) => {
  const cwd = createApp();
  const viteConfig = path.join(cwd, "vite.config.ts");
  writeFileSync(viteConfig, edit(readFileSync(viteConfig, "utf8")));
  expect(read(cwd, "vite.config.ts")).not.toMatch(/includes\('node_modules'\)/u);
  await install(cwd);
  expect(read(cwd, "vite.config.ts")).toMatch(
    /runes: \(\{ filename \}\) =>\s+filename\.split\(\/\[\/\\\\\]\/\)\.includes\('node_modules'\) \? undefined : true/u,
  );
});

test("keeps a runes option the app already sets", async () => {
  const cwd = createApp();
  const viteConfig = path.join(cwd, "vite.config.ts");
  writeFileSync(
    viteConfig,
    readFileSync(viteConfig, "utf8").replace(/runes: \([\s\S]*?: true/u, "runes: true"),
  );
  await install(cwd);
  expect(read(cwd, "vite.config.ts")).toContain("runes: true");
  expect(read(cwd, "vite.config.ts")).not.toContain("node_modules");
});

test("installs Zod for validation and keeps an existing version on reinstall", async () => {
  const cwd = createApp();
  await install(cwd);
  const manifest = JSON.parse(read(cwd, "package.json")) as {
    dependencies: Record<string, string>;
  };
  expect(manifest.dependencies.zod).toBe("^4.0.0");
  expect(read(cwd, "AGENTS.md")).toContain("Use Zod");
  manifest.dependencies.zod = "catalog:";
  writeFileSync(path.join(cwd, "package.json"), JSON.stringify(manifest));
  await install(cwd);
  expect(JSON.parse(read(cwd, "package.json"))).toMatchObject({
    dependencies: { zod: "catalog:" },
  });
});

test("upgrades the stock re-export to handlers with context", async () => {
  const cwd = createApp();
  await install(cwd);
  writeFileSync(
    path.join(cwd, "src/lib/server/rpc.ts"),
    'export { command, form, prerender, query } from "$app/server";',
  );
  await install(cwd);
  expect(read(cwd, "src/lib/server/rpc.ts")).toContain("run(data, getRequestEvent())");
});
