import { writeFileSync } from "node:fs";
import path from "node:path";

import { bundledRules, selectRules } from "./rule-selection.ts";

const selected = selectRules(bundledRules());

const target = path.join(import.meta.dirname, "..", "src", "rule-catalog.ts");
writeFileSync(
  target,
  `export const ruleCatalog = ${JSON.stringify(selected, null, 2)} as const;\n`,
);
console.log(`Wrote ${selected.length} rules to ${path.relative(process.cwd(), target)}`);
