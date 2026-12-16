import { isBuiltin } from "node:module";
import { defineRule } from "vite-plus/lint/plugins";
import type { Context, ESTree } from "vite-plus/lint/plugins";

import {
  appRootOf,
  isEndpointFile,
  isFeatureServerEntry,
  isFeatureServerPath,
  isPublicEntry,
  isRemoteFile,
  isRpcModule,
  locate,
  resolveImport,
} from "../architecture.ts";
import type { ModuleLocation, SliceLocation } from "../architecture.ts";
import { allowedImports, LAYERS, mayImport } from "../layers.ts";
import { messages } from "../messages.ts";

type LayeredLocation = Exclude<ModuleLocation, { layer: "unclassified" | "outside" }>;

type Violation =
  | {
      readonly messageId: "layerImport";
      readonly data: { from: string; to: string; allowed: string; instead: string };
    }
  | {
      readonly messageId: "crossFeature" | "crossEntity";
      readonly data: { from: string; to: string };
    }
  | { readonly messageId: "deepImport"; readonly data: { layer: string; slice: string } }
  | {
      readonly messageId: "featureServerApi" | "featureServerOutsideRemote";
      readonly data: { feature: string };
    }
  | {
      readonly messageId:
        | "serverCapability"
        | "databaseOutsideQueries"
        | "serverOutsideFeatureServer"
        | "rpcOutsideRemote";
    };

const isLayered = (location: ModuleLocation): location is LayeredLocation =>
  location.layer !== "unclassified" && location.layer !== "outside";

const mayUseFeatureServer = (importer: string, from: LayeredLocation): boolean =>
  from.layer === "entry" || (from.layer === "routes" && isEndpointFile(importer));

const ownSliceViolation = (
  importer: string,
  from: SliceLocation,
  to: SliceLocation,
): Violation | undefined => {
  const reachesServer = isFeatureServerPath(to.rest) && !isFeatureServerPath(from.rest);
  return to.layer === "features" && reachesServer && !isRemoteFile(importer)
    ? { messageId: "featureServerOutsideRemote", data: { feature: to.slice } }
    : undefined;
};

const sliceViolation = (
  importer: string,
  from: LayeredLocation,
  to: SliceLocation,
): Violation | undefined => {
  if ((from.layer === "features" || from.layer === "entities") && from.layer === to.layer) {
    if (from.slice === to.slice) return ownSliceViolation(importer, from, to);
    const messageId = to.layer === "features" ? "crossFeature" : "crossEntity";
    return { messageId, data: { from: from.slice, to: to.slice } };
  }
  if (isPublicEntry(to.rest)) return undefined;
  if (to.layer === "features" && isFeatureServerPath(to.rest)) {
    return isFeatureServerEntry(to.rest) && mayUseFeatureServer(importer, from)
      ? undefined
      : { messageId: "featureServerApi", data: { feature: to.slice } };
  }
  return { messageId: "deepImport", data: { layer: to.layer, slice: to.slice } };
};

const serverViolation = (
  importer: string,
  from: LayeredLocation,
  serverModule: string,
): Violation | undefined => {
  const isFeatureRemote = from.layer === "features" && isRemoteFile(importer);
  if (
    from.layer === "features" &&
    /^db(?:$|[/?#]|\.[jt]s$)/u.test(serverModule) &&
    !from.rest.startsWith("queries/")
  ) {
    return { messageId: "databaseOutsideQueries" };
  }
  if (isRpcModule(serverModule)) {
    const isSelf = from.layer === "server" && isRpcModule(from.rest);
    return isFeatureRemote || isSelf ? undefined : { messageId: "rpcOutsideRemote" };
  }
  if (from.layer === "features" && !isFeatureRemote && !isFeatureServerPath(from.rest)) {
    return { messageId: "serverOutsideFeatureServer" };
  }
  const [capability = "", ...parts] = serverModule.split("/");
  if (!capability || capability.includes(".")) return { messageId: "serverCapability" };
  if (from.layer === "server" && from.rest.startsWith(`${capability}/`)) return undefined;
  return isPublicEntry(parts.join("/"))
    ? undefined
    : { messageId: "deepImport", data: { layer: "server", slice: capability } };
};

const violationFor = (
  importer: string,
  from: LayeredLocation,
  to: LayeredLocation,
): Violation | undefined => {
  if (!mayImport(from.layer, to.layer)) {
    return {
      messageId: "layerImport",
      data: {
        from: LAYERS[from.layer].path,
        to: LAYERS[to.layer].path,
        allowed: allowedImports(from.layer),
        instead: LAYERS[from.layer].instead,
      },
    };
  }
  if (to.layer === "features" || to.layer === "entities") {
    return sliceViolation(importer, from, to);
  }
  return to.layer === "server" ? serverViolation(importer, from, to.rest) : undefined;
};

const checkSource = (
  context: Context,
  appRoot: string,
  from: LayeredLocation,
  source: ESTree.Expression,
): void => {
  if (source.type !== "Literal" || typeof source.value !== "string") return;
  if (
    (from.layer === "shared" || from.layer === "entities") &&
    (isBuiltin(source.value) ||
      /^(?:\$app\/(?:server|env\/private)|\$env\/(?:dynamic|static)\/private|drizzle-orm)(?:\/|$)/u.test(
        source.value,
      ))
  ) {
    context.report({ node: source, messageId: "browserSafe" });
    return;
  }
  const target = resolveImport(source.value, context.filename, appRoot);
  if (target === undefined) return;
  const to = locate(appRoot, target);
  const violation = isLayered(to) ? violationFor(context.filename, from, to) : undefined;
  if (violation !== undefined) context.report({ node: source, ...violation });
};

export const moduleBoundaries = defineRule({
  meta: {
    type: "problem",
    messages: {
      serverCapability: messages.serverCapability,
      browserSafe: messages.browserSafe,
      requestEvent: messages.requestEvent,
      databaseOutsideQueries: messages.databaseOutsideQueries,
      layerImport: messages.layerImport,
      crossFeature: messages.crossFeature,
      crossEntity: messages.crossEntity,
      indexExports: messages.indexExports,
      deepImport: messages.deepImport,
      featureServerApi: messages.featureServerApi,
      featureServerOutsideRemote: messages.featureServerOutsideRemote,
      serverOutsideFeatureServer: messages.serverOutsideFeatureServer,
      rpcOutsideRemote: messages.rpcOutsideRemote,
      remoteOutsideFeature: messages.remoteOutsideFeature,
      unclassifiedFile: messages.unclassifiedFile,
    },
  },
  create: (context) => {
    const appRoot = appRootOf(context.filename);
    if (appRoot === undefined) return {};
    const from = locate(appRoot, context.filename);
    if (!isLayered(from)) {
      return from.layer === "unclassified"
        ? { Program: (node) => context.report({ node, messageId: "unclassifiedFile" }) }
        : {};
    }
    const rpc = from.layer === "server" && isRpcModule(from.rest);
    const checkEvent = (source: ESTree.Expression, name: string, reexport = false) => {
      if (name !== "getRequestEvent" && name !== "*") return;
      if (source.type !== "Literal" || typeof source.value !== "string") return;
      if (source.value === "$app/server") {
        if (rpc && !reexport && name === "getRequestEvent") return;
      } else {
        if (name === "*") return;
        const target = resolveImport(source.value, context.filename, appRoot);
        if (!target) return;
        const to = locate(appRoot, target);
        if (to.layer !== "server" || !isRpcModule(to.rest)) return;
      }
      context.report({ node: source, messageId: "requestEvent" });
    };
    const check = (source: ESTree.Expression): void => checkSource(context, appRoot, from, source);
    return {
      Program: (node) => {
        if (
          (from.layer === "features" || from.layer === "entities") &&
          /(?:^|\/)index\.[jt]s$/u.test(from.rest)
        ) {
          for (const statement of node.body) {
            if (
              statement.type === "ExportAllDeclaration" ||
              (statement.type === "ExportNamedDeclaration" && statement.source !== null)
            )
              continue;
            context.report({ node: statement, messageId: "indexExports" });
          }
        }
        if (from.layer === "server" && !rpc && !from.rest.includes("/")) {
          context.report({ node, messageId: "serverCapability" });
        }
        if (isRemoteFile(context.filename) && from.layer !== "features") {
          context.report({ node, messageId: "remoteOutsideFeature" });
        }
      },
      ImportDeclaration: (node) => {
        check(node.source);
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportNamespaceSpecifier") checkEvent(node.source, "*");
          if (specifier.type === "ImportSpecifier") {
            const { imported } = specifier;
            checkEvent(
              node.source,
              imported.type === "Identifier" ? imported.name : imported.value,
            );
          }
        }
      },
      ExportAllDeclaration: (node) => {
        check(node.source);
        checkEvent(node.source, "*");
      },
      ExportNamedDeclaration: (node) => {
        if (node.source !== null) check(node.source);
        for (const { local, exported } of node.specifiers) {
          const name = exported.type === "Identifier" ? exported.name : exported.value;
          if (rpc && name === "getRequestEvent") {
            context.report({ node: exported, messageId: "requestEvent" });
          } else if (node.source !== null) {
            checkEvent(node.source, local.type === "Identifier" ? local.name : local.value, true);
          }
        }
      },
      ImportExpression: (node) => {
        check(node.source);
        checkEvent(node.source, "*");
      },
    };
  },
});
