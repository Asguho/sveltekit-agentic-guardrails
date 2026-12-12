import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

type OxlintRule = { readonly scope: string; readonly value: string; readonly category: string };

const CATEGORIES = new Set(["correctness", "suspicious", "pedantic", "perf"]);
const SCOPES = new Set(["eslint", "typescript", "unicorn", "import", "oxc", "promise"]);

const vitePlusRequire = createRequire(
  createRequire(import.meta.url).resolve("vite-plus/package.json"),
);

export const oxlintBin = path.join(
  path.dirname(vitePlusRequire.resolve("oxlint/package.json")),
  "bin",
  "oxlint",
);

export const bundledRules = (): readonly OxlintRule[] =>
  JSON.parse(
    execFileSync(process.execPath, [oxlintBin, "--rules", "--format=json"], { encoding: "utf8" }),
  ) as readonly OxlintRule[];

export const selectRules = (rules: readonly OxlintRule[]): string[] =>
  rules
    .filter((rule) => CATEGORIES.has(rule.category) && SCOPES.has(rule.scope))
    .map((rule) => `${rule.scope}/${rule.value}`)
    .toSorted();
