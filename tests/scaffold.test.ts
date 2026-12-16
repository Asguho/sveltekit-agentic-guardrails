import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, expect, test } from "vite-plus/test";

import { lintApp, packageRoot } from "./oxlint.ts";

const app = "tests/scaffold-output";
const src = path.join(packageRoot, app, "src");
const cli = path.join(packageRoot, "dist/cli.mjs");

const run = (...args: string[]): { status: number | null; output: string } => {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: packageRoot,
    encoding: "utf8",
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
};

beforeEach(() => {
  mkdirSync(path.join(src, "lib/server"), { recursive: true });
  writeFileSync(
    path.join(src, "lib/server/rpc.ts"),
    'export { command, form, prerender, query } from "$app/server";\n',
  );
});

afterEach(() => {
  rmSync(path.join(packageRoot, app), { recursive: true, force: true });
});

test("scaffolded features and entities pass every guardrail", () => {
  expect(run("new", "feature", "shopping-cart", "--src", src).status).toBe(0);
  expect(run("new", "entity", "order", "--src", src).status).toBe(0);
  expect(lintApp(app).map((diagnostic) => `${diagnostic.filename}: ${diagnostic.message}`)).toEqual(
    [],
  );
  expect(run(src)).toEqual({ status: 0, output: "" });
});

test("a scaffolded feature exports its component and loads data through a remote function", () => {
  run("new", "feature", "shopping-cart", "--src", src);
  const feature = path.join(src, "lib/features/shopping-cart");
  expect(readFileSync(path.join(feature, "index.ts"), "utf8")).toContain(
    'export { default as ShoppingCart } from "./components/ShoppingCart.svelte";',
  );
  expect(readFileSync(path.join(feature, "shopping-cart.remote.ts"), "utf8")).toContain(
    'import { query } from "#lib/server/rpc.ts";',
  );
});

test("scaffolds an explicit access policy with passwordless auth", () => {
  mkdirSync(path.join(src, "lib/features/auth"), { recursive: true });
  writeFileSync(path.join(src, "lib/features/auth/auth.remote.ts"), "");
  expect(run("new", "feature", "orders", "--src", src).status).toBe(0);
  expect(readFileSync(path.join(src, "lib/features/orders/orders.remote.ts"), "utf8")).toContain(
    'query({ access: "authenticated" }, () => loadOrders())',
  );
});

test("refuses to overwrite an existing slice", () => {
  run("new", "entity", "order", "--src", src);
  const { status, output } = run("new", "entity", "order", "--src", src);
  expect(status).toBe(1);
  expect(output).toContain("already exists");
});

test("suggests a kebab-case name", () => {
  const { status, output } = run("new", "feature", "ShoppingCart", "--src", src);
  expect(status).toBe(1);
  expect(output).toContain("use 'shopping-cart' instead of 'ShoppingCart'");
});
