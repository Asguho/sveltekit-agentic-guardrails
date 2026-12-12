import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import guardrails from "../dist/lint.mjs";
import { oxlintBin } from "../scripts/rule-selection.ts";

export type Diagnostic = {
  readonly code: string;
  readonly filename: string;
  readonly message: string;
  readonly labels: ReadonlyArray<{ readonly span: { readonly line: number } }>;
};

export const packageRoot = path.join(import.meta.dirname, "..");

export const lintApp = (app: string): Diagnostic[] => {
  const configFile = path.join(packageRoot, `.oxlintrc.${path.basename(app)}.json`);
  writeFileSync(
    configFile,
    JSON.stringify({
      plugins: ["eslint", "typescript", "unicorn", "oxc", "import"],
      overrides: guardrails({ app, maxFileLines: 1000 }),
    }),
  );
  try {
    const result = spawnSync(
      process.execPath,
      [oxlintBin, "-c", configFile, "--format=json", `${app}/src/`],
      { cwd: packageRoot, encoding: "utf8" },
    );
    return (JSON.parse(result.stdout) as { diagnostics: Diagnostic[] }).diagnostics;
  } finally {
    rmSync(configFile, { force: true });
  }
};
