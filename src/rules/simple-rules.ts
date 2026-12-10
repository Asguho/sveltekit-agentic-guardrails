import { defineRule } from "vite-plus/lint/plugins";
import type { ESTree } from "vite-plus/lint/plugins";

import { isAdapterFile, isServerLoadFile } from "../architecture.ts";
import { DEFAULT_MAX_FILE_LINES, messages } from "../messages.ts";
import { countLines } from "../svelte-file.ts";

const EFFECT_RUNES = new Set(["$effect", "$effect.pre", "$effect.root"]);
const LIFECYCLE_FUNCTIONS = new Set(["onMount", "onDestroy", "beforeUpdate", "afterUpdate"]);

const calleeName = (callee: ESTree.Expression): string | undefined => {
  if (callee.type === "Identifier") return callee.name;
  if (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.object.type === "Identifier" &&
    callee.property.type === "Identifier"
  ) {
    return `${callee.object.name}.${callee.property.name}`;
  }
  return undefined;
};

const exportName = (name: ESTree.ModuleExportName): string =>
  name.type === "Literal" ? name.value : name.name;

const maxLinesOption = (options: readonly unknown[]): number => {
  const [first] = options;
  if (
    typeof first === "object" &&
    first !== null &&
    "max" in first &&
    typeof first.max === "number"
  ) {
    return first.max;
  }
  return DEFAULT_MAX_FILE_LINES;
};

export const noServerLoad = defineRule({
  meta: { type: "problem", messages: { noServerLoad: messages.noServerLoad } },
  create: (context) => ({
    Program: (node) => {
      if (isServerLoadFile(context.filename)) context.report({ node, messageId: "noServerLoad" });
    },
  }),
});

export const noEffect = defineRule({
  meta: { type: "problem", messages: { noEffect: messages.noEffect } },
  create: (context) => {
    if (isAdapterFile(context.filename)) return {};
    return {
      CallExpression: (node) => {
        const name = calleeName(node.callee);
        if (name !== undefined && EFFECT_RUNES.has(name)) {
          context.report({ node, messageId: "noEffect", data: { name } });
        }
      },
      ImportDeclaration: (node) => {
        if (node.source.value !== "svelte") return;
        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") continue;
          const name = exportName(specifier.imported);
          if (LIFECYCLE_FUNCTIONS.has(name)) {
            context.report({ node: specifier, messageId: "noEffect", data: { name } });
          }
        }
      },
    };
  },
});

export const noClass = defineRule({
  meta: { type: "suggestion", messages: { noClass: messages.noClass } },
  create: (context) => ({
    ClassDeclaration: (node) => context.report({ node, messageId: "noClass" }),
    ClassExpression: (node) => context.report({ node, messageId: "noClass" }),
  }),
});

export const noComments = defineRule({
  meta: { type: "suggestion", messages: { noComments: messages.noComments } },
  create: (context) => ({
    Program: () => {
      const isDeclarationFile = context.filename.endsWith(".d.ts");
      for (const comment of context.sourceCode.getAllComments()) {
        const isTypeReference =
          isDeclarationFile && comment.type === "Line" && comment.value.startsWith("/ <reference");
        if (!isTypeReference) context.report({ node: comment, messageId: "noComments" });
      }
    },
  }),
});

export const maxFileLines = defineRule({
  meta: {
    type: "suggestion",
    messages: { maxFileLines: messages.maxFileLines },
    schema: [
      {
        type: "object",
        properties: { max: { type: "integer", minimum: 1 } },
        additionalProperties: false,
      },
    ],
  },
  create: (context) => ({
    Program: (node) => {
      if (context.filename.endsWith(".svelte")) return;
      const max = maxLinesOption(context.options);
      const lines = countLines(context.sourceCode.text);
      if (lines > max) {
        context.report({
          node,
          messageId: "maxFileLines",
          data: { lines: String(lines), max: String(max) },
        });
      }
    },
  }),
});
