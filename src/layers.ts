export type LayerName =
  | "routes"
  | "params"
  | "entry"
  | "features"
  | "entities"
  | "shared"
  | "server";

export type Layer = {
  readonly path: string;
  readonly holds: string;
  readonly mayImport: readonly LayerName[];
  readonly instead: string;
};

export const SRC_ROOT_FILES = [
  "app.d.ts",
  "env.ts",
  "hooks.server.ts",
  "hooks.client.ts",
  "hooks.ts",
  "instrumentation.server.ts",
  "service-worker.ts",
] as const;

export const LAYERS: Readonly<Record<LayerName, Layer>> = {
  routes: {
    path: "src/routes",
    holds: "pages, layouts and +server.ts endpoints that compose features, without business logic",
    mayImport: ["features", "entities", "shared"],
    instead:
      "Routes compose features: render a feature's components, which call its remote functions, and call #lib/features/<feature>/server/index.ts from +server.ts.",
  },
  params: {
    path: "src/params",
    holds: "param matchers, pure functions of one URL segment",
    mayImport: ["entities", "shared"],
    instead: "A param matcher only checks the segment's shape; do lookups in the feature.",
  },
  entry: {
    path: "src/hooks.server.ts",
    holds: `SvelteKit's own files at the src root: ${SRC_ROOT_FILES.join(", ")} and tests`,
    mayImport: ["features", "entities", "shared", "server"],
    instead: "Keep hooks to wiring: call into a feature's server API or src/lib/server.",
  },
  features: {
    path: "src/lib/features/<feature>",
    holds: "one user-facing capability: its components, remote functions and server code",
    mayImport: ["entities", "shared", "server"],
    instead:
      "Features are composed in routes: pass data and components in through props or snippets.",
  },
  entities: {
    path: "src/lib/entities/<entity>",
    holds: "one domain concept used by several features: types, schemas and pure functions",
    mayImport: ["shared"],
    instead:
      "Entities are pure domain code. Move code that needs a feature, the server or another entity into the feature that uses it, and refer to other entities by id.",
  },
  shared: {
    path: "src/lib/shared",
    holds: "browser-safe, business-agnostic UI components and utilities",
    mayImport: [],
    instead:
      "Shared code knows nothing about the app. Move this module into the entity or feature it belongs to, or take what it needs as a parameter.",
  },
  server: {
    path: "src/lib/server",
    holds:
      "rpc.ts and reusable server infrastructure grouped by capability, such as db, jwt and rate-limit",
    mayImport: ["entities", "shared"],
    instead:
      "Infrastructure must not depend on features or routes. Move feature logic into src/lib/features/<feature>/server and have it call src/lib/server.",
  },
};

export const LAYER_NAMES = Object.keys(LAYERS) as readonly LayerName[];

export const SLICED_LAYERS = new Set<LayerName>(["features", "entities"]);

export const mayImport = (from: LayerName, to: LayerName): boolean =>
  from === to || LAYERS[from].mayImport.includes(to);

const joinList = (items: readonly string[]): string =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1) ?? ""}`;

export const allowedImports = (from: LayerName): string => {
  const allowed = LAYERS[from].mayImport.map((name) => LAYERS[name].path);
  return allowed.length === 0 ? "only its own modules" : `only ${joinList(allowed)}`;
};

export const layerMap = (): string =>
  joinList(
    LAYER_NAMES.filter((name) => name !== "entry").map(
      (name) => `${LAYERS[name].path} (${LAYERS[name].holds})`,
    ),
  );
