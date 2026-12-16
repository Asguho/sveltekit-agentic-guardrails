import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, expect, test } from "vite-plus/test";

import guardrails from "../dist/lint.mjs";
import { bundledRules, selectRules } from "../scripts/rule-selection.ts";
import { DEFAULT_MAX_FILE_LINES } from "../src/messages.ts";
import { ruleCatalog } from "../src/rule-catalog.ts";
import { lintApp, packageRoot } from "./oxlint.ts";
import type { Diagnostic } from "./oxlint.ts";

const longFile = path.join(packageRoot, "tests/fixture/src/lib/shared/long.ts");
const fixture = "tests/fixture/src/";

const GUARDED_CODES = new Set([
  "eslint(no-magic-numbers)",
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
  "guardrails(remote-exports)",
  "guardrails(filename-conventions)",
]);

const locationOf = (diagnostic: Diagnostic): string =>
  `${diagnostic.filename.slice(fixture.length)}:${diagnostic.labels[0]?.span.line ?? 0}`;

let diagnostics: Diagnostic[] = [];
let reported: string[] = [];

beforeAll(() => {
  writeFileSync(
    longFile,
    Array.from(
      { length: DEFAULT_MAX_FILE_LINES + 1 },
      (_, index) => `export const v${index} = ${index};`,
    ).join("\n"),
  );
  diagnostics = lintApp("tests/fixture");
  reported = diagnostics
    .map((diagnostic) => `${locationOf(diagnostic)} ${diagnostic.code}`)
    .toSorted();
});

afterAll(() => {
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
      "lib/features/cart/event.remote.ts:1 guardrails(module-boundaries)",
      "lib/features/cart/event.remote.ts:2 guardrails(module-boundaries)",
      "lib/features/cart/event.remote.ts:4 guardrails(module-boundaries)",
      "lib/features/cart/event.remote.ts:5 guardrails(module-boundaries)",
      "lib/features/cart/event.remote.ts:3 guardrails(remote-exports)",
      "lib/features/cart/event.remote.ts:4 guardrails(remote-exports)",
      "lib/features/cart/event.remote.ts:5 guardrails(remote-exports)",
      "lib/features/cart/leak.remote.ts:1 guardrails(remote-exports)",
      "lib/features/cart/raw.remote.ts:3 guardrails(remote-exports)",
      "lib/features/cart/helpers.remote.ts:3 guardrails(remote-exports)",
      "lib/features/cart/helpers.remote.ts:6 guardrails(remote-exports)",
      "lib/features/cart/helpers.remote.ts:7 guardrails(remote-exports)",
      "lib/features/cart/helpers.remote.js:3 guardrails(remote-exports)",
      "lib/features/cart/raw.remote.ts:1 eslint(no-restricted-imports)",
      "lib/shared/cycle-a.ts:1 import(no-cycle)",
      "lib/shared/cycle-b.ts:1 import(no-cycle)",
      "lib/shared/disguised.ts:1 guardrails(no-comments)",
      "lib/shared/format.ts:1 guardrails(module-boundaries)",
      "lib/shared/env.ts:1 guardrails(module-boundaries)",
      "lib/shared/magic.ts:1 eslint(no-magic-numbers)",
      "lib/shared/magic.ts:2 eslint(no-magic-numbers)",
      "lib/entities/order/discount.ts:1 guardrails(module-boundaries)",
      "lib/entities/order/private.ts:1 guardrails(module-boundaries)",
      "lib/entities/customer/customer.ts:1 guardrails(module-boundaries)",
      "lib/entities/loose.ts:1 guardrails(module-boundaries)",
      "lib/features/cart/server/leak.ts:1 guardrails(module-boundaries)",
      "lib/features/cart/leak.remote.ts:1 guardrails(module-boundaries)",
      "lib/features/cart/pricing.ts:2 guardrails(module-boundaries)",
      "lib/features/cart/pricing.ts:3 guardrails(module-boundaries)",
      "lib/server/auth/index.ts:1 guardrails(module-boundaries)",
      "lib/server/misc.ts:1 guardrails(module-boundaries)",
      "lib/server/auth/leak.ts:1 guardrails(module-boundaries)",
      "lib/features/cart/queries/leak.ts:1 guardrails(module-boundaries)",
      "lib/features/cart/server/secret.ts:1 guardrails(module-boundaries)",
      "lib/shared/private.ts:1 guardrails(module-boundaries)",
      "lib/shared/private.ts:2 guardrails(module-boundaries)",
      "lib/shared/private.ts:3 guardrails(module-boundaries)",
      "lib/utils/helpers.ts:1 guardrails(module-boundaries)",
      "utils.ts:1 guardrails(module-boundaries)",
      "routes/api/raw/+server.ts:1 guardrails(module-boundaries)",
      "routes/orders/+page.ts:1 guardrails(module-boundaries)",
      "lib/shared/long.ts:1 guardrails(max-file-lines)",
      "routes/+page.server.ts:1 guardrails(no-server-load)",
      "routes/+page.svelte:3 guardrails(module-boundaries)",
      "routes/data.remote.ts:1 guardrails(module-boundaries)",
      "routes/data.remote.ts:1 guardrails(module-boundaries)",
      "lib/features/userProfile/index.ts:1 guardrails(filename-conventions)",
      "lib/features/userProfile/index.ts:1 guardrails(module-boundaries)",
      "lib/features/checkout/server/index.js:1 guardrails(module-boundaries)",
      "lib/entities/customer/index.ts:1 guardrails(module-boundaries)",
      "lib/shared/formatDate.ts:1 guardrails(filename-conventions)",
      "lib/features/cart/components/Size.svelte:4 eslint(no-restricted-globals)",
      "lib/features/cart/components/Size.svelte:5 eslint(no-restricted-properties)",
      "lib/features/cart/components/Size.svelte:6 eslint(no-restricted-properties)",
    ].toSorted(),
  );
});

test.each([
  ["lib/features/checkout/server/index.js:1", "re-exports only"],
  ["lib/entities/customer/index.ts:1", "re-exports only"],
  ["lib/server/misc.ts:1", "Put reusable server code in src/lib/server/<capability>/"],
  ["lib/features/cart/queries/leak.ts:1", "through its public API '#lib/server/db/index.ts'"],
  ["lib/shared/private.ts:2", "Keep shared and entity modules browser-safe"],
  ["lib/features/cart/helpers.remote.ts:3", "Move helpers to this feature's server/ folder"],
  ["lib/features/cart/event.remote.ts:1", "Use the final RPC handler argument"],
  ["lib/features/cart/event.remote.ts:2", "Use the final RPC handler argument"],
  [
    "lib/shared/env.ts:1",
    "'src/lib/shared' must not import from 'src/lib/server': it may import only its own modules.",
  ],
  [
    "lib/entities/order/discount.ts:1",
    "'src/lib/entities/<entity>' must not import from 'src/lib/features/<feature>': it may import only src/lib/shared.",
  ],
  [
    "lib/server/auth/index.ts:1",
    "'src/lib/server' must not import from 'src/lib/features/<feature>'",
  ],
  ["routes/api/raw/+server.ts:1", "'src/routes' must not import from 'src/lib/server'"],
  ["lib/entities/customer/customer.ts:1", "Entity 'customer' must not import from entity 'order'."],
  [
    "lib/features/cart/pricing.ts:2",
    "Import 'order' through its public API '#lib/entities/order/index.ts'",
  ],
  [
    "lib/features/cart/pricing.ts:3",
    "Move database access into src/lib/features/<feature>/queries/",
  ],
  [
    "routes/orders/+page.ts:1",
    "Feature 'cart''s server code is reached through '#lib/features/cart/server/index.ts'",
  ],
  ["lib/utils/helpers.ts:1", "This file is outside the architecture."],
  ["utils.ts:1", "This file is outside the architecture."],
  ["lib/entities/loose.ts:1", "This file is outside the architecture."],
])("%s explains its boundary violation", (location, expected) => {
  const messages = diagnostics
    .filter((diagnostic) => locationOf(diagnostic) === location)
    .map((diagnostic) => diagnostic.message);
  expect(messages).toEqual([expect.stringContaining(expected)]);
});

test("leaves conforming files clean", () => {
  const clean = [
    "app.d.ts",
    "lib/server/rpc.ts",
    "lib/features/cart/index.ts",
    "lib/features/cart/cart.remote.ts",
    "lib/features/cart/queries/db.ts",
    "lib/features/cart/clock.adapter.svelte.ts",
    "lib/features/cart/cart-store.svelte.ts",
    "lib/features/checkout/index.ts",
    "lib/shared/annotated.ts",
    "lib/entities/order/index.ts",
    "lib/entities/order/total.ts",
    "lib/features/cart/server/index.ts",
    "lib/server/db/client.ts",
    "hooks.server.ts",
    "routes/api/cart/+server.ts",
    "params/integer.ts",
    "routes/(app)/blog/[slug]/+page.ts",
  ];
  expect(reported.filter((entry) => clean.some((file) => entry.startsWith(`${file}:`)))).toEqual(
    [],
  );
});

test("the rule catalog is exactly what the generator selects from the bundled oxlint", () => {
  expect([...ruleCatalog]).toEqual(selectRules(bundledRules()));
});

test("every configured native rule exists in the bundled oxlint", () => {
  const known = new Set(bundledRules().map((rule) => `${rule.scope}/${rule.value}`));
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
