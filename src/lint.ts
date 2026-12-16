import type { OxlintOverride } from "vite-plus/lint";

import { DEFAULT_MAX_FILE_LINES, messages } from "./messages.ts";
import { ruleCatalog } from "./rule-catalog.ts";

export type GuardrailsOptions = {
  readonly app: string;
  readonly maxFileLines?: number;
};

export const magicNumbers: NonNullable<OxlintOverride["rules"]> = {
  "eslint/no-magic-numbers": [
    "error",
    {
      ignore: [-1, 0, 1],
      ignoreArrayIndexes: true,
      ignoreTypeIndexes: true,
      detectObjects: true,
      enforceConst: true,
    },
  ],
};

const PLUGIN_SPECIFIER = "@asguho/sveltekit-agentic-guardrails/oxlint-plugin";

const RUNES = [
  "$state",
  "$derived",
  "$effect",
  "$props",
  "$bindable",
  "$inspect",
  "$host",
] as const;

const SUPERSEDED_RULES = new Set([
  "eslint/max-lines",
  "eslint/no-inline-comments",
  "eslint/no-warning-comments",
  "eslint/max-classes-per-file",
  "typescript/ban-ts-comment",
  "typescript/no-extraneous-class",
  "typescript/prefer-ts-expect-error",
  "unicorn/no-static-only-class",
]);

const KIT_CONVENTION_CONFLICTS = new Set(["eslint/no-underscore-dangle"]);

const STRICT_EXTRAS = [
  "import/no-cycle",
  "typescript/no-explicit-any",
  "typescript/no-non-null-assertion",
] as const;

const RAW_REMOTE_FUNCTIONS = {
  paths: [
    {
      name: "$app/server",
      importNames: ["query", "command", "form", "prerender"],
      message: messages.rawRemoteFunction,
    },
  ],
};

const RESIZE_OBSERVER_HOSTS = ["window", "globalThis", "self"] as const;

const strictRules = Object.fromEntries(
  [...ruleCatalog, ...STRICT_EXTRAS]
    .filter((rule) => !SUPERSEDED_RULES.has(rule) && !KIT_CONVENTION_CONFLICTS.has(rule))
    .map((rule) => [rule, "error"]),
);

export default function guardrails({
  app,
  maxFileLines = DEFAULT_MAX_FILE_LINES,
}: GuardrailsOptions): OxlintOverride[] {
  const src = app === "." || app === "" ? "src" : `${app.replace(/\/+$/u, "")}/src`;
  return [
    {
      files: [`${src}/**/*.{js,ts,svelte}`],
      plugins: ["eslint", "typescript", "unicorn", "import", "oxc", "promise"],
      jsPlugins: [{ name: "guardrails", specifier: PLUGIN_SPECIFIER }],
      rules: {
        ...strictRules,
        ...magicNumbers,
        "eslint/no-restricted-imports": ["error", RAW_REMOTE_FUNCTIONS],
        "eslint/no-restricted-globals": [
          "error",
          { name: "ResizeObserver", message: messages.noResizeObserver },
        ],
        "eslint/no-restricted-properties": [
          "error",
          ...RESIZE_OBSERVER_HOSTS.map((object) => ({
            object,
            property: "ResizeObserver",
            message: messages.noResizeObserver,
          })),
        ],
        "guardrails/no-server-load": "error",
        "guardrails/no-effect": "error",
        "guardrails/no-class": "error",
        "guardrails/no-comments": "error",
        "guardrails/max-file-lines": ["error", { max: maxFileLines }],
        "guardrails/remote-exports": "error",
        "guardrails/module-boundaries": "error",
        "guardrails/filename-conventions": "error",
      },
    },
    {
      files: [`${src}/**/*.remote.{ts,js}`, `${src}/lib/server/rpc.{ts,js}`],
      plugins: ["typescript"],
      rules: {
        "typescript/prefer-readonly-parameter-types": [
          "error",
          {
            allow: [
              { from: "lib", name: "Request" },
              { from: "file", name: "Locals" },
            ],
          },
        ],
      },
    },
    {
      files: [`${src}/hooks.server.{ts,js}`],
      plugins: ["typescript"],
      rules: {
        "typescript/prefer-readonly-parameter-types": [
          "error",
          { allow: [{ from: "package", package: "@sveltejs/kit", name: "RequestEvent" }] },
        ],
      },
    },
    {
      files: [`${src}/**/*.svelte`, `${src}/**/*.svelte.{js,ts}`],
      globals: Object.fromEntries(RUNES.map((rune) => [rune, "readonly"])),
    },
    {
      files: [`${src}/**/*.d.ts`],
      plugins: ["unicorn"],
      rules: { "unicorn/require-module-specifiers": "off" },
    },
    {
      files: [`${src}/routes/+layout.svelte`],
      plugins: ["import"],
      rules: { "import/no-unassigned-import": ["error", { allow: ["./layout.css"] }] },
    },
    {
      files: [`${src}/lib/server/db/index.ts`],
      plugins: ["import"],
      rules: { "import/no-namespace": ["error", { ignore: ["./schema", "./schema.ts"] }] },
    },
    {
      files: [`${src}/lib/server/rpc.{js,ts}`],
      rules: { "eslint/no-restricted-imports": "off" },
    },
  ];
}
