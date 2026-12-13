#!/usr/bin/env node
import { globSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { filenameViolation } from "./filenames.ts";
import { DEFAULT_MAX_FILE_LINES } from "./messages.ts";
import { checkSvelteSource } from "./svelte-file.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { "max-lines": { type: "string", default: String(DEFAULT_MAX_FILE_LINES) } },
});

const maxLines = Number.parseInt(values["max-lines"], 10);
const roots = positionals.length > 0 ? positionals : ["src"];

const findingsIn = (root: string, file: string): string[] => {
  const filename = filenameViolation(path.relative(root, file).split(path.sep).join("/"));
  const content = checkSvelteSource(readFileSync(file, "utf8"), maxLines);
  return [...(filename === undefined ? [] : [{ line: 1, message: filename }]), ...content].map(
    (finding) => `${file}:${finding.line}: ${finding.message}`,
  );
};

const findings = roots.flatMap((root) =>
  globSync(`${root}/**/*.svelte`, { exclude: (file) => file.includes("node_modules") })
    .toSorted()
    .flatMap((file) => findingsIn(root, file)),
);

if (findings.length > 0) {
  writeFileSync(
    2,
    `${findings.join("\n")}\n\n${findings.length} guardrail violation(s) in .svelte files.\n`,
  );
  process.exitCode = 1;
}
