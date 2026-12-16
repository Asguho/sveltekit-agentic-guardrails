import { defineRule } from "vite-plus/lint/plugins";
import type { ESTree } from "vite-plus/lint/plugins";

import { appRootOf, isRemoteFile, isRpcModule, locate, resolveImport } from "../architecture.ts";
import { messages } from "../messages.ts";

const helpers = new Set(["query", "form", "command", "prerender"]);

function rpcImports(program: ESTree.Program, filename: string, root: string) {
  const names = new Set<string>();
  const namespaces = new Set<string>();
  for (const node of program.body) {
    if (node.type !== "ImportDeclaration" || node.importKind === "type") continue;
    const target = resolveImport(node.source.value, filename, root);
    if (!target) continue;
    const location = locate(root, target);
    if (location.layer !== "server" || !isRpcModule(location.rest)) continue;
    for (const specifier of node.specifiers) {
      if (specifier.type === "ImportNamespaceSpecifier") namespaces.add(specifier.local.name);
      if (specifier.type !== "ImportSpecifier" || specifier.importKind === "type") continue;
      const { imported } = specifier;
      if (helpers.has(imported.type === "Identifier" ? imported.name : imported.value)) {
        names.add(specifier.local.name);
      }
    }
  }
  return (value: ESTree.Expression | null) => {
    if (value?.type !== "CallExpression") return false;
    const { callee } = value;
    if (callee.type === "Identifier") return names.has(callee.name);
    return (
      callee.type === "MemberExpression" &&
      !callee.computed &&
      callee.object.type === "Identifier" &&
      namespaces.has(callee.object.name) &&
      callee.property.type === "Identifier" &&
      helpers.has(callee.property.name)
    );
  };
}

export const remoteExports = defineRule({
  meta: { type: "problem", messages: { remoteExports: messages.remoteExports } },
  create: (context) => {
    const { filename } = context;
    const root = appRootOf(filename);
    if (!root || !isRemoteFile(filename) || locate(root, filename).layer !== "features") return {};
    return {
      Program: (program) => {
        const isRpc = rpcImports(program, filename, root);
        for (const node of program.body) {
          if (
            node.type === "ImportDeclaration" ||
            node.type === "TSTypeAliasDeclaration" ||
            node.type === "TSInterfaceDeclaration"
          )
            continue;
          if (node.type === "ExportNamedDeclaration") {
            if (node.exportKind === "type") continue;
            const declaration = node.declaration;
            if (
              declaration?.type === "VariableDeclaration" &&
              declaration.kind === "const" &&
              declaration.declarations.every(
                ({ id, init }) => id.type === "Identifier" && isRpc(init),
              )
            )
              continue;
          }
          context.report({ node, messageId: "remoteExports" });
        }
      },
    };
  },
});
