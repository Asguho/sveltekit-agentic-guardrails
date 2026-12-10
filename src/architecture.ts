import path from "node:path";

export type ModuleLocation =
  | { readonly kind: "feature"; readonly feature: string; readonly rest: string }
  | { readonly kind: "shared" }
  | { readonly kind: "routes" }
  | { readonly kind: "rpc" }
  | { readonly kind: "other" };

const LIB_ALIASES = ["#lib", "$lib"] as const;
const RPC_FILES = new Set(["rpc", "rpc.ts", "rpc.js"]);
const PUBLIC_ENTRIES = new Set(["", "index", "index.ts", "index.js"]);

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

export const locate = (appRoot: string, file: string): ModuleLocation => {
  const segments = path.posix.relative(`${appRoot}/src`, toPosix(file)).split("/");
  const [area, section, name, ...rest] = segments;
  if (area === "routes") return { kind: "routes" };
  if (area !== "lib") return { kind: "other" };
  if (section === "features" && name !== undefined) {
    return { kind: "feature", feature: name, rest: rest.join("/") };
  }
  if (section === "shared") return { kind: "shared" };
  if (section === "server" && name !== undefined && RPC_FILES.has(name) && rest.length === 0) {
    return { kind: "rpc" };
  }
  return { kind: "other" };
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

export const isAdapterFile = (file: string): boolean => /\.adapter\.svelte\.(?:ts|js)$/u.test(file);

export const isServerLoadFile = (file: string): boolean =>
  /(?:^|[/\\])\+(?:page|layout)\.server\.(?:ts|js)$/u.test(file);

export const isPublicEntry = (rest: string): boolean => PUBLIC_ENTRIES.has(rest);

export const isFeatureServerPath = (rest: string): boolean =>
  rest === "server" || rest.startsWith("server/");
