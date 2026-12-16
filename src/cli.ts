#!/usr/bin/env node
import { globSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { filenameViolation } from "./filenames.ts";
import { DEFAULT_MAX_FILE_LINES } from "./messages.ts";
import { nextStep, scaffold } from "./scaffold.ts";
import type { SliceKind } from "./scaffold.ts";
import { checkSvelteSource } from "./svelte-file.ts";

const USAGE = `Usage:
  agentic-guardrails [roots...] [--max-lines <n>]    check .svelte files (default root: src)
  agentic-guardrails new feature <name> [--src <dir>]
  agentic-guardrails new entity <name> [--src <dir>]`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    "max-lines": { type: "string", default: String(DEFAULT_MAX_FILE_LINES) },
    src: { type: "string", default: "src" },
  },
});

const isSliceKind = (kind: string | undefined): kind is SliceKind =>
  kind === "feature" || kind === "entity";

const runNew = ([kind, name]: readonly string[]): void => {
  if (!isSliceKind(kind) || name === undefined) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  try {
    for (const file of scaffold(kind, name, values.src)) console.log(`created ${file}`);
    console.log(nextStep(kind, name));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
};

const findingsIn = (root: string, file: string, maxLines: number): string[] => {
  const filename = filenameViolation(path.relative(root, file).split(path.sep).join("/"));
  const content = checkSvelteSource(readFileSync(file, "utf8"), maxLines);
  return [...(filename === undefined ? [] : [{ line: 1, message: filename }]), ...content].map(
    (finding) => `${file}:${finding.line}: ${finding.message}`,
  );
};

const runCheck = (roots: readonly string[]): void => {
  const maxLines = Number.parseInt(values["max-lines"], 10);
  const findings = roots.flatMap((root) =>
    globSync(`${root}/**/*.svelte`, { exclude: (file) => file.includes("node_modules") })
      .toSorted()
      .flatMap((file) => findingsIn(root, file, maxLines)),
  );

  if (findings.length > 0) {
    writeFileSync(
      process.stderr.fd,
      `${findings.join("\n")}\n\n${findings.length} guardrail violation(s) in .svelte files.\n`,
    );
    process.exitCode = 1;
  }
};

if (positionals[0] === "new") runNew(positionals.slice(1));
else runCheck(positionals.length > 0 ? positionals : ["src"]);
