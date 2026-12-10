import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

type OxlintRule = { readonly scope: string; readonly value: string; readonly category: string };

const CATEGORIES = new Set(["correctness", "suspicious", "pedantic", "perf"]);
const SCOPES = new Set(["eslint", "typescript", "unicorn", "import", "oxc", "promise"]);

const vitePlusRequire = createRequire(
  createRequire(import.meta.url).resolve("vite-plus/package.json"),
);
const oxlintPackage = vitePlusRequire.resolve("oxlint/package.json");
const oxlintBin = path.join(path.dirname(oxlintPackage), "bin", "oxlint");

const rules = JSON.parse(
  execFileSync(process.execPath, [oxlintBin, "--rules", "--format=json"], { encoding: "utf8" }),
) as readonly OxlintRule[];

const selected = rules
  .filter((rule) => CATEGORIES.has(rule.category) && SCOPES.has(rule.scope))
  .map((rule) => `${rule.scope}/${rule.value}`)
  .toSorted();

const target = path.join(import.meta.dirname, "..", "src", "rule-catalog.ts");
writeFileSync(
  target,
  `export const ruleCatalog = ${JSON.stringify(selected, null, 2)} as const;\n`,
);
console.log(`Wrote ${selected.length} rules to ${path.relative(process.cwd(), target)}`);
