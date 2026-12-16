import { spawnSync } from "node:child_process";
import path from "node:path";

import { expect, test } from "vite-plus/test";

import { DEFAULT_MAX_FILE_LINES } from "../src/messages.ts";
import { checkSvelteSource } from "../src/svelte-file.ts";

const packageRoot = path.join(import.meta.dirname, "..");

test("finds markup and style comments but ignores script blocks", () => {
  const source = [
    "<script>",
    "  const html = '<!-- not markup -->';",
    "</script>",
    "<!-- markup -->",
    "<p>{html}</p>",
    "<style>",
    "  /* css */",
    "</style>",
  ].join("\n");
  const markupLine = 4;
  const styleLine = 7;
  expect(checkSvelteSource(source, DEFAULT_MAX_FILE_LINES).map((finding) => finding.line)).toEqual([
    markupLine,
    styleLine,
  ]);
});

test("counts every physical line of a component, markup included", () => {
  const length = DEFAULT_MAX_FILE_LINES + 1;
  const source = `${Array.from({ length }, () => "<p>x</p>").join("\n")}\n`;
  expect(checkSvelteSource(source, DEFAULT_MAX_FILE_LINES)).toEqual([
    { line: 1, message: expect.stringContaining("1001 lines (max 1000)") },
  ]);
  expect(checkSvelteSource(source, length)).toEqual([]);
});

test("the CLI reports script-less components that oxlint never sees", () => {
  const result = spawnSync(process.execPath, ["dist/cli.mjs", "tests/fixture/src"], {
    cwd: packageRoot,
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
  });
  expect(result.status).toBe(1);
  expect(result.stderr.split("\n").filter((line) => line.includes(".svelte:"))).toEqual([
    expect.stringMatching(
      /^tests\/fixture\/src\/lib\/features\/cart\/components\/Cart\.svelte:14: Comments/u,
    ),
    expect.stringMatching(
      /^tests\/fixture\/src\/lib\/features\/cart\/components\/CartLine\.svelte:1: Comments/u,
    ),
    expect.stringMatching(
      /^tests\/fixture\/src\/lib\/features\/cart\/components\/CartLine\.svelte:5: Comments/u,
    ),
    expect.stringMatching(
      /^tests\/fixture\/src\/lib\/features\/cart\/components\/cart-summary\.svelte:1: Svelte components use PascalCase.*'CartSummary\.svelte'/u,
    ),
    expect.stringMatching(
      /^tests\/fixture\/src\/lib\/shared\/\+page\.svelte:1: '\+page\.svelte' is not a SvelteKit route file/u,
    ),
  ]);
});
