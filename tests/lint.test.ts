import { execFileSync, spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { afterAll, beforeAll, expect, test } from "vite-plus/test";

import guardrails from "../dist/lint.mjs";

type Diagnostic = {
  readonly code: string;
  readonly filename: string;
  readonly labels: ReadonlyArray<{ readonly span: { readonly line: number } }>;
};

const packageRoot = path.join(import.meta.dirname, "..");
const configFile = path.join(packageRoot, ".oxlintrc.test.json");
const longFile = path.join(packageRoot, "tests/fixture/src/lib/shared/long.ts");
const fixture = "tests/fixture/src/";

const vitePlusRequire = createRequire(
  createRequire(import.meta.url).resolve("vite-plus/package.json"),
);
const oxlintBin = path.join(
  path.dirname(vitePlusRequire.resolve("oxlint/package.json")),
  "bin",
  "oxlint",
);

const GUARDED_CODES = new Set([
  "eslint(no-restricted-imports)",
  "import(no-cycle)",
  "eslint(no-restricted-globals)",
  "eslint(no-restricted-properties)",
  "guardrails(no-server-load)",
  "guardrails(no-effect)",
  "guardrails(no-class)",
  "guardrails(no-comments)",
  "guardrails(max-file-lines)",
  "guardrails(module-boundaries)",
  "guardrails(filename-conventions)",
]);

const lintFixture = (): string[] => {
  const result = spawnSync(
    process.execPath,
    [oxlintBin, "-c", configFile, "--format=json", fixture],
    {
      cwd: packageRoot,
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
    },
  );
  const { diagnostics } = JSON.parse(result.stdout) as { diagnostics: Diagnostic[] };
  return diagnostics
    .map((diagnostic) => {
      const line = diagnostic.labels[0]?.span.line ?? 0;
      return `${diagnostic.filename.slice(fixture.length)}:${line} ${diagnostic.code}`;
    })
    .toSorted();
};

let reported: string[] = [];

beforeAll(() => {
  writeFileSync(
    configFile,
    JSON.stringify({
      plugins: ["eslint", "typescript", "unicorn", "oxc", "import"],
      overrides: guardrails({ app: "tests/fixture", maxFileLines: 1000 }),
    }),
  );
  writeFileSync(
    longFile,
    Array.from({ length: 1001 }, (_, index) => `export const v${index} = ${index};`).join("\n"),
  );
  reported = lintFixture();
});

afterAll(() => {
  rmSync(configFile, { force: true });
  rmSync(longFile, { force: true });
});

test("reports every guardrail violation in the fixture and nothing else", () => {
  expect(reported.filter((entry) => GUARDED_CODES.has(entry.split(" ")[1] ?? ""))).toEqual(
    [
      "lib/features/cart/components/Cart.svelte:11 guardrails(no-class)",
      "lib/features/cart/components/Cart.svelte:2 guardrails(no-effect)",
      "lib/features/cart/components/Cart.svelte:3 guardrails(module-boundaries)",
      "lib/features/cart/components/Cart.svelte:4 guardrails(module-boundaries)",
      "lib/features/cart/components/Cart.svelte:5 guardrails(no-comments)",
      "lib/features/cart/components/Cart.svelte:7 guardrails(no-effect)",
      "lib/features/cart/raw.remote.ts:1 eslint(no-restricted-imports)",
      "lib/shared/cycle-a.ts:1 import(no-cycle)",
      "lib/shared/cycle-b.ts:1 import(no-cycle)",
      "lib/shared/format.ts:1 guardrails(module-boundaries)",
      "lib/shared/long.ts:1 guardrails(max-file-lines)",
      "routes/+page.server.ts:1 guardrails(no-server-load)",
      "routes/+page.svelte:3 guardrails(module-boundaries)",
      "routes/data.remote.ts:1 guardrails(module-boundaries)",
      "routes/data.remote.ts:1 guardrails(module-boundaries)",
      "lib/features/userProfile/index.ts:1 guardrails(filename-conventions)",
      "lib/shared/formatDate.ts:1 guardrails(filename-conventions)",
      "lib/features/cart/components/Size.svelte:4 eslint(no-restricted-globals)",
      "lib/features/cart/components/Size.svelte:5 eslint(no-restricted-properties)",
      "lib/features/cart/components/Size.svelte:6 eslint(no-restricted-properties)",
    ].toSorted(),
  );
});

test("leaves conforming files clean", () => {
  const clean = [
    "app.d.ts",
    "lib/server/rpc.ts",
    "lib/features/cart/index.ts",
    "lib/features/cart/cart.remote.ts",
    "lib/features/cart/server/db.ts",
    "lib/features/cart/clock.adapter.svelte.ts",
    "lib/features/checkout/index.ts",
    "params/integer.ts",
    "routes/(app)/blog/[slug]/+page.ts",
  ];
  expect(reported.filter((entry) => clean.some((file) => entry.startsWith(`${file}:`)))).toEqual(
    [],
  );
});

test("the generated rule catalog matches the bundled oxlint", () => {
  const output = execFileSync(process.execPath, [oxlintBin, "--rules", "--format=json"], {
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
  });
  const known = new Set(
    (JSON.parse(output) as Array<{ scope: string; value: string }>).map(
      (rule) => `${rule.scope}/${rule.value}`,
    ),
  );
  const configured = Object.keys(guardrails({ app: "." })[0]?.rules ?? {}).filter(
    (rule) => !rule.startsWith("guardrails/"),
  );
  expect(configured.filter((rule) => !known.has(rule))).toEqual([]);
});

test("limits the official add-on import exceptions to the generated stylesheet and schema", () => {
  expect(
    reported.filter(
      (entry) =>
        entry.includes("import(no-namespace)") || entry.includes("import(no-unassigned-import)"),
    ),
  ).toEqual([
    "lib/server/db/index.ts:2 import(no-namespace)",
    "routes/+layout.svelte:3 import(no-unassigned-import)",
  ]);
});
