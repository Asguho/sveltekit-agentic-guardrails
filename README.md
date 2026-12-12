# @asguho/sveltekit-agentic-guardrails

An [sv](https://svelte.dev/docs/cli/overview) add-on that turns a SvelteKit 3 app in a [Vite+](https://viteplus.dev) monorepo into one that coding agents cannot quietly erode: remote functions instead of server loads, a closed set of architecture layers with enforced imports, no `$effect`, classes only in `*.svelte.ts`, no comments, and every correctness, suspicious, pedantic and perf rule oxlint ships.

## Usage

```sh
vp create vite:monorepo
cd <monorepo>
vp create svelte          # pass the app name, e.g. `-- web`; vp puts it under apps/
cd apps/<app>
npx sv add @asguho/sveltekit-agentic-guardrails
vp install
```

## Architecture

Every code file in `src` belongs to exactly one layer, and a layer imports only the layers listed for it. The table lives in [`src/layers.ts`](src/layers.ts) and drives the lint rule, its messages and the generated `AGENTS.md`.

| Layer                        | Holds                                                                    | May import                         |
| ---------------------------- | ------------------------------------------------------------------------ | ---------------------------------- |
| `src/routes`                 | Pages, layouts and `+server.ts` endpoints that compose features          | features, entities, shared         |
| `src/params`                 | Param matchers                                                           | entities, shared                   |
| `src/hooks.server.ts` etc.   | SvelteKit's own files at the src root, plus tests                        | features, entities, shared, server |
| `src/lib/features/<feature>` | One user-facing capability: components, remote functions and server code | entities, shared, server           |
| `src/lib/entities/<entity>`  | One domain concept: types, schemas and pure functions                    | shared                             |
| `src/lib/shared`             | Business-agnostic UI and utilities                                       | nothing                            |
| `src/lib/server`             | Infrastructure: `rpc.ts`, the database client, auth                      | entities, shared                   |

Features and entities are slices: a slice never imports a sibling, and everything else reaches it through its `index.ts`. A feature's `server/` folder is reached from its own `*.remote.ts` files, and from `+server.ts` endpoints and `hooks.server.ts` through `server/index.ts`.

Start a slice with the scaffolder, which writes files that already pass every rule:

```sh
vp exec agentic-guardrails new feature shopping-cart   # index.ts, a component, a remote query and server/index.ts
vp exec agentic-guardrails new entity order            # index.ts with the entity type
```

## What the add-on changes

| File                               | Change                                                                                                                                                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/<app>/vite.config.ts`        | Enables `experimental.remoteFunctions` and `compilerOptions.experimental.async` through the official `experimental` add-on, and forces runes mode (`compilerOptions.runes`) outside `node_modules`, replacing a missing or `false` `runes` option |
| root `vite.config.ts`              | Adds `...guardrails({ app: "apps/<app>" })` to `lint.overrides` and turns on `typeAware` and `typeCheck`                                                                                                                                          |
| `src/lib/server/rpc.ts`            | Creates it if missing: re-exports `query`, `command`, `form` and `prerender`, the single place to add auth and other policies later. An existing file is never touched                                                                            |
| `src/lib/index.ts`, `src/app.d.ts` | Removes the template's comment-only barrel and the template's own `app.d.ts` comments; other comments are kept                                                                                                                                    |
| app `package.json`                 | `check` runs `svelte-check --fail-on-warnings` and `agentic-guardrails`                                                                                                                                                                           |
| root `package.json`                | Adds this package and runs `vp run -r check` in `ready`                                                                                                                                                                                           |
| `AGENTS.md`, `CLAUDE.md`           | Documents the architecture and rules for agents                                                                                                                                                                                                   |

## Rules

| Rule                                                              | Enforces                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `guardrails/no-server-load`                                       | No `+page.server.ts` or `+layout.server.ts`                                                                                                                                                                                                                                   |
| `eslint/no-restricted-imports`                                    | Remote function helpers come from `#lib/server/rpc.ts`, not `$app/server`                                                                                                                                                                                                     |
| `guardrails/module-boundaries`                                    | Code files live in a layer from the table above, layers import only what the table allows, slices never import siblings and are reached through `index.ts`, server code is reached only as described above, and remote functions live in features                             |
| `guardrails/no-effect`                                            | `$effect`, `$effect.pre`, `$effect.root`, `onMount`, `onDestroy`, `beforeUpdate` and `afterUpdate` only in `*.adapter.svelte.ts`                                                                                                                                              |
| `eslint/no-restricted-globals`, `eslint/no-restricted-properties` | No `ResizeObserver`, including `window.`, `globalThis.` and `self.` access: use dimension bindings or `svelte/reactivity/window`                                                                                                                                              |
| `guardrails/no-class`                                             | Classes only in `*.svelte.ts` modules                                                                                                                                                                                                                                         |
| `guardrails/no-comments`                                          | No comments in source, which also removes `oxlint-disable`, `@ts-ignore` and `@ts-expect-error`. `/*! license */` notices, `/* #__PURE__ */` annotations and `/// <reference>` in `.d.ts` are allowed. Config files are outside `src` and exempt                              |
| `guardrails/filename-conventions`                                 | PascalCase components, kebab-case modules with SvelteKit suffixes, kebab-case directories, route segments whose literal parts are lowercase (`product-[id=integer]`, `sitemap.xml`, `[x+2e]well-known`) plus groups, `+` files only in `src/routes`, lowercase param matchers |
| `guardrails/max-file-lines`                                       | At most 1000 lines per `.ts` or `.js` file                                                                                                                                                                                                                                    |
| `import/no-cycle`                                                 | No import cycles                                                                                                                                                                                                                                                              |
| oxlint categories                                                 | `correctness`, `suspicious`, `pedantic` and `perf` for the eslint, typescript, unicorn, import, oxc and promise plugins, except `eslint/no-underscore-dangle`, which conflicts with SvelteKit's `_password`-style sensitive form fields                                       |

oxlint only parses the `<script>` blocks of `.svelte` files and skips components without one, so the `agentic-guardrails` CLI covers `.svelte` files: file names, the 1000-line limit and markup or `<style>` comments, including `svelte-ignore`.

## Requirements

- SvelteKit 3 with TypeScript and Svelte 5 in runes mode.
- The root lint config must enable oxlint's `import` plugin at the top level for `import/no-cycle` to build the module graph. The preset that `vp create vite:monorepo` installs does.

## Development

```sh
pnpm install
pnpm test        # builds, then lints tests/fixture with the real config
pnpm generate    # refreshes src/rule-catalog.ts from the bundled oxlint
```

Try the add-on locally from an app directory with `npx sv add file:<path-to-this-repo>`.
