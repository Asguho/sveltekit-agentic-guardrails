import { LAYER_NAMES, LAYERS } from "./layers.ts";

const layerRows = LAYER_NAMES.map((name) => {
  const { path, holds, mayImport } = LAYERS[name];
  const allowed = mayImport.map((other) => `\`${LAYERS[other].path}\``).join(", ");
  return `| \`${path}\` | ${holds} | ${allowed === "" ? "nothing" : allowed} |`;
}).join("\n");

export const AGENTS_HEADING = "## Architecture guardrails";

export const agentsSection = `${AGENTS_HEADING}

This app is linted by \`@asguho/sveltekit-agentic-guardrails\`. Every lint error states the fix: apply it instead of working around it. Rules cannot be disabled from code, because comments are not allowed, so \`oxlint-disable\`, \`@ts-ignore\` and \`svelte-ignore\` are unavailable. Rule changes go through the root \`vite.config.ts\` and need human review.

### Layers

Every code file lives in exactly one layer, and a layer imports only the layers listed for it. A file anywhere else in \`src\` is a lint error.

| Layer | Holds | May import |
| --- | --- | --- |
${layerRows}

Start a new slice with the scaffolder instead of creating folders by hand: \`vp exec agentic-guardrails new feature <name>\` or \`vp exec agentic-guardrails new entity <name>\`.

\`\`\`
src/lib/features/<feature>/
  index.ts                     public API for routes: components and remote functions
  <name>.remote.ts             remote functions: query, form, command, prerender
  queries/                     all feature imports of the database client and schema
  server/index.ts              server API, only for +server.ts endpoints and hooks.server.ts
  server/                      private workflows used by this feature's RPCs and server code
  components/
  <name>.adapter.svelte.ts     the only place for $effect
src/lib/entities/<entity>/
  index.ts                     public API: types, schemas and pure functions
\`\`\`

### Where code belongs

Start in the feature that owns the behavior. Keep its workflows in \`server/\` and database access in \`queries/\`. Extract code when another caller needs the same behavior.

- A business concept used by multiple features belongs in \`entities/<entity>/\`. Keep entities pure. Leave database queries with the owning feature.
- Reusable server infrastructure belongs in \`src/lib/server/<capability>/\`. Import it through \`#lib/server/<capability>/index.ts\`. Only files in that capability can import its internals. Keep \`rpc.ts\` at the server root.
- Put browser-safe UI and utilities that could work in an unrelated app in \`shared/\`. Keep Node APIs, private environment variables and database code out of shared modules and entities.
- Name modules for their purpose. Prefer \`db/results.ts\` over a catch-all \`helpers.ts\`. JWT signing belongs in \`server/jwt/\`. Cookie names, lifetimes and sign-in policy belong in \`features/auth/server/\`.

### Error handling

- Queries return data, \`null\` for an expected missing row, or an empty array for an empty collection. Let unexpected database failures propagate with their original cause and stack.
- Use \`better-result\` for expected failures when callers need to choose how to respond. Prefer discriminated error types. Avoid wrapping a query only to turn its error into an HTTP 500.
- Translate business failures into \`invalid()\`, \`error()\` or \`redirect()\` in the RPC handler. Use SvelteKit's \`handleError\` for centralized reporting of unexpected failures.

### Rules

- **Numbers:** Give limits, durations and other policy values meaningful constant names. Include units for durations. Use named HTTP status codes. Oxlint allows \`-1\`, \`0\`, \`1\`, array indexes and type indexes. Share validation limits between forms and their schemas.
- **Validation:** Use Zod for input schemas. Import \`{ z }\` from \`zod\` and pass the schema to the remote function helper.
- **Data loading:** no \`+page.server.ts\` or \`+layout.server.ts\`. Define remote functions with the helpers from \`#lib/server/rpc.ts\` in a feature's \`*.remote.ts\` and \`await\` them in components.
- **RPC exports:** In \`*.remote.ts\` and \`*.remote.js\`, keep only imports, types and direct RPC exports like \`export const getCart = query(...);\`. Move standalone helpers to the feature's \`server/\` folder and database access to \`queries/\`.
- **Request context:** Destructure the last RPC handler argument, for example \`({ cookies }) => cookies.get("theme")\`. With the passwordless add-on, always specify \`access\` in the options. For validation, include \`input: schema\`. The handler receives \`(data, event)\`. Validated forms also provide \`event.issue\`. Only forms and commands may change cookies. Hooks receive \`event\` directly. Pass only the fields helpers need. Only \`src/lib/server/rpc.ts\` may import \`getRequestEvent\`.
- **Index files:** In features and entities, keep \`index.ts\` and \`index.js\` for direct re-exports only, including \`server/index.ts\`. Define types, functions and values in sibling modules. Infrastructure under \`src/lib/server/\` may initialize clients in its entry points.
- **Slices:** a feature never imports another feature, and an entity never imports another entity. Routes compose features through props and snippets; move shared business concepts into an entity. From outside, import a slice only through its \`index.ts\`. \`#lib\` imports resolve through package.json \`imports\`, so always write the file extension.
- **Database:** Only files in \`src/lib/features/<feature>/queries/\` may import \`#lib/server/db/index.ts\` inside a feature. Re-export required tables and result helpers from that entry point. Call these private functions from the same feature’s remote functions or server code.
- **Server code:** \`src/lib/server\` and a feature's \`server/\` folder are reached from a feature's \`*.remote.ts\` files. \`+server.ts\` endpoints and \`hooks.server.ts\` use \`#lib/features/<feature>/server/index.ts\`.
- **Reactivity:** no \`$effect\`, \`onMount\`, \`onDestroy\`, \`beforeUpdate\` or \`afterUpdate\`. Use \`$derived\`, function bindings (\`bind:value={get, set}\`), event handlers and \`{@attach}\`. Only \`*.adapter.svelte.ts\` files may synchronize with external systems.
- **Element size:** no \`ResizeObserver\`. Use dimension bindings (\`bind:clientWidth\`, \`bind:clientHeight\`, \`bind:offsetWidth\`, \`bind:offsetHeight\`, \`bind:contentRect\`, \`bind:contentBoxSize\`, \`bind:borderBoxSize\`, \`bind:devicePixelContentBoxSize\`), and \`innerWidth\`/\`innerHeight\` from \`svelte/reactivity/window\` for the window.
- **Classes:** only in \`*.svelte.ts\` modules, for reactive state held in \`$state\` fields. Elsewhere write factory functions that return objects.
- **No comments:** if code needs explaining, rename, extract a function or encode the rule in types. If a comment would justify a workaround, fix the root cause. Only \`/*! license */\` notices and \`/* #__PURE__ */\` bundler annotations are allowed. Config files are exempt.
- **File names:** components are PascalCase (\`CartLine.svelte\`); modules are kebab-case with SvelteKit suffixes (\`cart-store.svelte.ts\`, \`cart.remote.ts\`, \`clock.adapter.svelte.ts\`); directories are kebab-case; route directories may also be \`(group)\` or mix lowercase literal text with \`[param]\`, \`[[optional]]\`, \`[...rest]\`, \`[param=matcher]\` and escapes (\`product-[id=integer]\`, \`sitemap.xml\`, \`[x+2e]well-known\`); \`+\` files only in \`src/routes\`; param matchers in \`src/params\` are lowercase identifiers.
- **File size:** at most 1000 lines per \`.ts\` or \`.svelte\` file. Split by responsibility.
- **Strictness:** no import cycles; oxlint's correctness, suspicious, pedantic and perf rules are errors, including type-aware rules.

### Verify

- \`vp check\` from the repository root: format, lint, type-aware lint and type check.
- \`vp run check\` in this app: svelte-check with warnings as errors, plus the \`.svelte\` markup checks.
`;
