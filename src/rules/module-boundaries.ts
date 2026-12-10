import { defineRule } from "vite-plus/lint/plugins";
import type { Context, ESTree } from "vite-plus/lint/plugins";

import {
  appRootOf,
  isFeatureServerPath,
  isPublicEntry,
  isRemoteFile,
  locate,
  resolveImport,
} from "../architecture.ts";
import type { ModuleLocation } from "../architecture.ts";
import { messages } from "../messages.ts";

type Violation =
  | { readonly messageId: "crossFeature"; readonly data: { from: string; to: string } }
  | { readonly messageId: "deepImport"; readonly data: { feature: string } }
  | { readonly messageId: "sharedImportsFeature" }
  | { readonly messageId: "featureServerOutsideRemote"; readonly data: { feature: string } }
  | { readonly messageId: "rpcOutsideRemote" };

const featureViolation = (
  importer: string,
  from: ModuleLocation,
  to: Extract<ModuleLocation, { kind: "feature" }>,
): Violation | undefined => {
  if (from.kind === "feature" && from.feature === to.feature) {
    const reachesServer = isFeatureServerPath(to.rest) && !isFeatureServerPath(from.rest);
    return reachesServer && !isRemoteFile(importer)
      ? { messageId: "featureServerOutsideRemote", data: { feature: to.feature } }
      : undefined;
  }
  if (from.kind === "feature") {
    return { messageId: "crossFeature", data: { from: from.feature, to: to.feature } };
  }
  if (from.kind === "shared") return { messageId: "sharedImportsFeature" };
  return isPublicEntry(to.rest)
    ? undefined
    : { messageId: "deepImport", data: { feature: to.feature } };
};

const violationFor = (
  importer: string,
  from: ModuleLocation,
  to: ModuleLocation,
): Violation | undefined => {
  if (to.kind === "feature") return featureViolation(importer, from, to);
  if (
    to.kind === "rpc" &&
    from.kind !== "rpc" &&
    !(from.kind === "feature" && isRemoteFile(importer))
  ) {
    return { messageId: "rpcOutsideRemote" };
  }
  return undefined;
};

const checkSource = (
  context: Context,
  appRoot: string,
  from: ModuleLocation,
  source: ESTree.Expression,
): void => {
  if (source.type !== "Literal" || typeof source.value !== "string") return;
  const target = resolveImport(source.value, context.filename, appRoot);
  if (target === undefined) return;
  const violation = violationFor(context.filename, from, locate(appRoot, target));
  if (violation !== undefined) context.report({ node: source, ...violation });
};

export const moduleBoundaries = defineRule({
  meta: {
    type: "problem",
    messages: {
      crossFeature: messages.crossFeature,
      deepImport: messages.deepImport,
      sharedImportsFeature: messages.sharedImportsFeature,
      featureServerOutsideRemote: messages.featureServerOutsideRemote,
      rpcOutsideRemote: messages.rpcOutsideRemote,
      remoteOutsideFeature: messages.remoteOutsideFeature,
    },
  },
  create: (context) => {
    const appRoot = appRootOf(context.filename);
    if (appRoot === undefined) return {};
    const from = locate(appRoot, context.filename);
    return {
      Program: (node) => {
        if (isRemoteFile(context.filename) && from.kind !== "feature") {
          context.report({ node, messageId: "remoteOutsideFeature" });
        }
      },
      ImportDeclaration: (node) => checkSource(context, appRoot, from, node.source),
      ExportAllDeclaration: (node) => checkSource(context, appRoot, from, node.source),
      ExportNamedDeclaration: (node) => {
        if (node.source !== null) checkSource(context, appRoot, from, node.source);
      },
      ImportExpression: (node) => checkSource(context, appRoot, from, node.source),
    };
  },
});
