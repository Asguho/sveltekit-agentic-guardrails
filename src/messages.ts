export const DEFAULT_MAX_FILE_LINES = 1000;

export const messages = {
  noServerLoad:
    "Server load functions and form actions are not allowed. Define a query, form or command in src/lib/features/<feature>/<name>.remote.ts and await it in the component.",
  noEffect:
    "{{name}} is only allowed in *.adapter.svelte.ts files that synchronize with an external system. Prefer $derived for computed values, function bindings (bind:value={get, set}) for two-way transforms, event handlers for user interactions and {@attach} for DOM work.",
  noClass:
    "Classes are not allowed. Write a factory function that returns an object; expose reactive state through getters over $state.",
  noComments:
    "Comments are not allowed. If the code needs explaining, restructure it: rename, extract a function or move the rule into types. If the comment justifies a workaround, fix the root cause.",
  maxFileLines:
    "File has {{lines}} lines (max {{max}}). Split it by responsibility: extract subcomponents, or move logic into a module inside the same feature.",
  crossFeature:
    "Feature '{{from}}' must not import from feature '{{to}}'. Features are composed in routes: pass data and components through props or snippets from a +page.svelte or +layout.svelte.",
  deepImport:
    "Import feature '{{feature}}' through its public API '#lib/features/{{feature}}/index.ts', not its internals. Export what you need from that file.",
  sharedImportsFeature:
    "src/lib/shared must not depend on features. Move the code into the feature, or move what both need into src/lib/shared.",
  featureServerOutsideRemote:
    "src/lib/features/{{feature}}/server is only importable from the feature's *.remote.ts files. Call a remote function instead.",
  rpcOutsideRemote:
    "#lib/server/rpc.ts is only importable from *.remote.ts files inside a feature.",
  remoteOutsideFeature:
    "Remote functions belong to a feature. Move this file to src/lib/features/<feature>/<name>.remote.ts.",
  rawRemoteFunction:
    "Import remote function helpers from '#lib/server/rpc.ts', not '$app/server'. The wrappers are where authentication and other cross-cutting policies live.",
  noResizeObserver:
    "ResizeObserver is not allowed. Use Svelte's dimension bindings on the element: bind:clientWidth, bind:clientHeight, bind:offsetWidth, bind:offsetHeight, bind:contentRect, bind:contentBoxSize, bind:borderBoxSize or bind:devicePixelContentBoxSize. For the window, import innerWidth or innerHeight from svelte/reactivity/window.",
  filenameComponent:
    "Svelte components use PascalCase file names: rename '{{name}}' to '{{suggestion}}'.",
  filenameModule:
    "Modules use kebab-case file names, optionally followed by a SvelteKit suffix (.svelte, .remote, .server, .client, .adapter.svelte, .d, .test, .spec): rename '{{name}}' to '{{suggestion}}'.",
  filenameDirectory:
    "Directories use kebab-case; inside src/routes they may also be [param], [[optional]], [...rest], [param=matcher] or (group): rename '{{name}}' to '{{suggestion}}'.",
  filenameRouteFile:
    "'{{name}}' is not a SvelteKit route file. Route files are +page.svelte, +layout.svelte, +error.svelte, +page.ts, +layout.ts and +server.ts, and they only belong in src/routes.",
  filenameParamMatcher:
    "Param matchers in src/params are lowercase identifiers so they can be referenced as [param=matcher]: rename '{{name}}' to '{{suggestion}}'.",
} as const;

export const format = (template: string, data: Readonly<Record<string, string | number>>): string =>
  template.replaceAll(/\{\{(\w+)\}\}/gu, (match: string, key: string) =>
    key in data ? String(data[key]) : match,
  );
