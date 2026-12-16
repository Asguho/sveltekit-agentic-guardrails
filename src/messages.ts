import { layerMap, SRC_ROOT_FILES } from "./layers.ts";

export const DEFAULT_MAX_FILE_LINES = 1000;

export const messages = {
  noServerLoad:
    "Server load functions and form actions are not allowed. Define a query, form or command in src/lib/features/<feature>/<name>.remote.ts and await it in the component.",
  noEffect:
    "{{name}} is only allowed in *.adapter.svelte.ts files that synchronize with an external system. Prefer $derived for computed values, function bindings (bind:value={get, set}) for two-way transforms, event handlers for user interactions and {@attach} for DOM work.",
  noClass:
    "Classes are only allowed in *.svelte.ts modules, for reactive state held in $state fields. Elsewhere write a factory function that returns an object.",
  noComments:
    "Comments are not allowed. If the code needs explaining, restructure it: rename, extract a function or move the rule into types. If the comment justifies a workaround, fix the root cause. Only /*! license */ notices and /* #__PURE__ */ bundler annotations are allowed.",
  maxFileLines:
    "File has {{lines}} lines (max {{max}}). Split it by responsibility: extract subcomponents, or move logic into a module inside the same feature.",
  layerImport: "'{{from}}' must not import from '{{to}}': it may import {{allowed}}. {{instead}}",
  crossFeature:
    "Feature '{{from}}' must not import from feature '{{to}}'. Features are composed in routes: pass data and components through props or snippets from a +page.svelte or +layout.svelte. If both features need the same domain types or logic, move them to src/lib/entities/<entity>.",
  crossEntity:
    "Entity '{{from}}' must not import from entity '{{to}}'. Refer to the other entity by id, or move the logic that needs both into the feature that uses it.",
  indexExports:
    "Keep feature and entity index files for re-exports only. Move the declaration to a sibling module and use export { name } from './module.ts' or export type { Name } from './module.ts'.",
  deepImport:
    "Import '{{slice}}' through its public API '#lib/{{layer}}/{{slice}}/index.ts', not its internals. Export what you need from that file.",
  featureServerApi:
    "Feature '{{feature}}''s server code is reached through '#lib/features/{{feature}}/server/index.ts', and only from +server.ts endpoints and hooks.server.ts. Pages and components call the feature's remote functions instead.",
  featureServerOutsideRemote:
    "src/lib/features/{{feature}}/server and queries/ are private to the feature's remote functions and server code. Call a remote function instead.",
  serverCapability:
    "Put reusable server code in src/lib/server/<capability>/ and expose it through index.ts. Keep feature-specific code in the feature's server/ folder. Only rpc.ts lives at the server root.",
  browserSafe:
    "Keep shared and entity modules browser-safe. Move server dependencies into a feature's server/ folder, database access into queries/, or reusable infrastructure into src/lib/server/<capability>/.",
  databaseOutsideQueries:
    "Move database access into src/lib/features/<feature>/queries/ and call it from the feature's remote functions or server code.",
  serverOutsideFeatureServer:
    "Inside a feature, src/lib/server is only importable from *.remote.ts files and the feature's server/ and queries/ folders. Move this code into src/lib/features/<feature>/server, or call a remote function.",
  rpcOutsideRemote:
    "#lib/server/rpc.ts is only importable from *.remote.ts files inside a feature.",
  unclassifiedFile: `This file is outside the architecture. Code lives in ${layerMap()}. At the src root only ${SRC_ROOT_FILES.join(", ")} and *.test.ts or *.spec.ts files are allowed. Move the file into the layer it belongs to.`,
  remoteExports:
    "Keep *.remote.ts and *.remote.js for RPC exports. Move helpers to this feature's server/ folder and database access to queries/. Export each RPC directly, e.g. export const getCart = query(...), using #lib/server/rpc.ts.",
  remoteOutsideFeature:
    "Remote functions belong to a feature. Move this file to src/lib/features/<feature>/<name>.remote.ts.",
  requestEvent:
    "Use the final RPC handler argument, e.g. ({ cookies }) => ... or (data, { cookies }) => .... In hooks use event. Pass required values to helpers instead of calling getRequestEvent().",
  rawRemoteFunction:
    "Import remote function helpers from '#lib/server/rpc.ts', not '$app/server'. The wrappers are where authentication and other cross-cutting policies live.",
  noResizeObserver:
    "ResizeObserver is not allowed. Use Svelte's dimension bindings on the element: bind:clientWidth, bind:clientHeight, bind:offsetWidth, bind:offsetHeight, bind:contentRect, bind:contentBoxSize, bind:borderBoxSize or bind:devicePixelContentBoxSize. For the window, import innerWidth or innerHeight from svelte/reactivity/window.",
  filenameComponent:
    "Svelte components use PascalCase file names: rename '{{name}}' to '{{suggestion}}'.",
  filenameModule:
    "Modules use kebab-case file names, optionally followed by a SvelteKit suffix (.svelte, .remote, .server, .client, .adapter.svelte, .d, .test, .spec): rename '{{name}}' to '{{suggestion}}'.",
  filenameDirectory:
    "Directories use kebab-case. Inside src/routes a directory may also be a (group), or mix lowercase literal text (letters, digits, '-' and '.') with [param], [[optional]], [...rest], [param=matcher] and escapes such as [x+2e]: rename '{{name}}' to '{{suggestion}}'.",
  filenameRouteFile:
    "'{{name}}' is not a SvelteKit route file. Route files are +page.svelte, +layout.svelte, +error.svelte, +page.ts, +layout.ts and +server.ts, and they only belong in src/routes.",
  filenameParamMatcher:
    "Param matchers in src/params are lowercase identifiers so they can be referenced as [param=matcher]: rename '{{name}}' to '{{suggestion}}'.",
} as const;

export const format = (template: string, data: Readonly<Record<string, string | number>>): string =>
  template.replaceAll(/\{\{(\w+)\}\}/gu, (match: string, key: string) =>
    key in data ? String(data[key]) : match,
  );
