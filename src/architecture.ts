import path from "node:path";

import { SRC_ROOT_FILES } from "./layers.ts";
import type { LayerName } from "./layers.ts";

export type SliceLocation = {
  readonly layer: "features" | "entities";
  readonly slice: string;
  readonly rest: string;
};

export type ModuleLocation =
  | SliceLocation
  | { readonly layer: Exclude<LayerName, SliceLocation["layer"]>; readonly rest: string }
  | { readonly layer: "unclassified" }
  | { readonly layer: "outside" };

const LIB_ALIASES = ["#lib", "$lib"] as const;
const PUBLIC_ENTRIES = new Set(["", "index", "index.ts", "index.js"]);
const RPC_FILES = new Set(["rpc", "rpc.ts", "rpc.js"]);
const ROOT_FILES = new Set<string>(SRC_ROOT_FILES);
const TEST_FILE = /\.(?:test|spec)\.(?:ts|js)$/u;
const ENDPOINT_FILE = /(?:^|[/\\])\+server\.(?:ts|js)$/u;

const toPosix = (file: string): string => file.split(path.sep).join("/");

export const appRootOf = (file: string): string | undefined => {
  const normalized = toPosix(file);
  const markerIndex = Math.max(
    normalized.lastIndexOf("/src/lib/"),
    normalized.lastIndexOf("/src/routes/"),
  );
  const index = markerIndex === -1 ? normalized.lastIndexOf("/src/") : markerIndex;
  return index === -1 ? undefined : normalized.slice(0, index);
};

const isEntryFile = (name: string): boolean =>
  ROOT_FILES.has(name.replace(/\.js$/u, ".ts")) || TEST_FILE.test(name);

const locateInLib = ([section, slice, ...rest]: readonly string[]): ModuleLocation => {
  if (
    (section === "features" || section === "entities") &&
    slice !== undefined &&
    rest.length > 0
  ) {
    return { layer: section, slice, rest: rest.join("/") };
  }
  if ((section === "shared" || section === "server") && slice !== undefined) {
    return { layer: section, rest: [slice, ...rest].join("/") };
  }
  return { layer: "unclassified" };
};

export const locate = (appRoot: string, file: string): ModuleLocation => {
  const segments = path.posix.relative(`${appRoot}/src`, toPosix(file)).split("/");
  const [area = "", ...rest] = segments;
  if (area === "..") return { layer: "outside" };
  if (area === "lib") return locateInLib(rest);
  if (area === "routes" || area === "params") return { layer: area, rest: rest.join("/") };
  if (area === "service-worker" || (rest.length === 0 && isEntryFile(area))) {
    return { layer: "entry", rest: segments.join("/") };
  }
  return { layer: "unclassified" };
};

export const resolveImport = (
  specifier: string,
  importer: string,
  appRoot: string,
): string | undefined => {
  if (specifier.startsWith(".")) {
    return path.posix.resolve(path.posix.dirname(toPosix(importer)), specifier);
  }
  const alias = LIB_ALIASES.find(
    (candidate) => specifier === candidate || specifier.startsWith(`${candidate}/`),
  );
  return alias === undefined ? undefined : `${appRoot}/src/lib${specifier.slice(alias.length)}`;
};

export const isRemoteFile = (file: string): boolean => /\.remote\.(?:ts|js)$/u.test(file);

export const isEndpointFile = (file: string): boolean => ENDPOINT_FILE.test(file);

export const isAdapterFile = (file: string): boolean => /\.adapter\.svelte\.(?:ts|js)$/u.test(file);

export const isRunesModule = (file: string): boolean => /\.svelte\.(?:ts|js)$/u.test(file);

export const isServerLoadFile = (file: string): boolean =>
  /(?:^|[/\\])\+(?:page|layout)\.server\.(?:ts|js)$/u.test(file);

export const isPublicEntry = (rest: string): boolean => PUBLIC_ENTRIES.has(rest);

export const isRpcModule = (rest: string): boolean => RPC_FILES.has(rest);

export const isFeatureServerPath = (rest: string): boolean =>
  rest === "server" ||
  rest.startsWith("server/") ||
  rest === "queries" ||
  rest.startsWith("queries/");

export const isFeatureServerEntry = (rest: string): boolean =>
  (rest === "server" || rest.startsWith("server/")) && isPublicEntry(rest.slice("server/".length));
