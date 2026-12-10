# @asguho/sveltekit-agentic-guardrails

An [sv](https://svelte.dev/docs/cli/overview) add-on that turns a SvelteKit 3 app in a [Vite+](https://viteplus.dev) monorepo into one that coding agents cannot quietly erode: remote functions instead of server loads, explicit feature boundaries, no `$effect`, no classes, no comments, and every correctness, suspicious, pedantic and perf rule oxlint ships.

## Usage

```sh
vp create vite:monorepo
cd <monorepo>
vp create svelte          # pass the app name, e.g. `-- web`; vp puts it under apps/
cd apps/<app>
npx sv add @asguho/sveltekit-agentic-guardrails
vp install
```

## What the add-on changes

| File                               | Change                                                                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `apps/<app>/vite.config.ts`        | Enables `experimental.remoteFunctions` and `compilerOptions.experimental.async` through the official `experimental` add-on |
| root `vite.config.ts`              | Adds `...guardrails({ app: "apps/<app>" })` to `lint.overrides` and turns on `typeAware` and `typeCheck`                   |
| `src/lib/server/rpc.ts`            | Re-exports `query`, `command`, `form` and `prerender`, the single place to add auth and other policies later               |
| `src/lib/index.ts`, `src/app.d.ts` | Removes the template's comment-only barrel and comments                                                                    |
| app `package.json`                 | `check` runs `svelte-check --fail-on-warnings` and `agentic-guardrails`                                                    |
| root `package.json`                | Adds this package and runs `vp run -r check` in `ready`                                                                    |
| `AGENTS.md`, `CLAUDE.md`           | Documents the architecture and rules for agents                                                                            |

## Rules

| Rule                                                              | Enforces                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `guardrails/no-server-load`                                       | No `+page.server.ts` or `+layout.server.ts`                                                                                                                                                                                                 |
| `eslint/no-restricted-imports`                                    | Remote function helpers come from `#lib/server/rpc.ts`, not `$app/server`                                                                                                                                                                   |
| `guardrails/module-boundaries`                                    | Features never import other features, everything else imports a feature only through its `index.ts`, `shared` never imports features, a feature's `server/` is only reachable from its `*.remote.ts`, and remote functions live in features |
| `guardrails/no-effect`                                            | `$effect`, `$effect.pre`, `$effect.root`, `onMount`, `onDestroy`, `beforeUpdate` and `afterUpdate` only in `*.adapter.svelte.ts`                                                                                                            |
| `eslint/no-restricted-globals`, `eslint/no-restricted-properties` | No `ResizeObserver`, including `window.`, `globalThis.` and `self.` access: use dimension bindings or `svelte/reactivity/window`                                                                                                            |
| `guardrails/no-class`                                             | No classes                                                                                                                                                                                                                                  |
| `guardrails/no-comments`                                          | No comments in source, which also removes `oxlint-disable`, `@ts-ignore` and `@ts-expect-error`. Config files are outside `src` and exempt                                                                                                  |
| `guardrails/filename-conventions`                                 | PascalCase components, kebab-case modules with SvelteKit suffixes, kebab-case directories plus route params and groups, `+` files only in `src/routes`, lowercase param matchers                                                            |
| `guardrails/max-file-lines`                                       | At most 1000 lines per `.ts` or `.js` file                                                                                                                                                                                                  |
| `import/no-cycle`                                                 | No import cycles                                                                                                                                                                                                                            |
| oxlint categories                                                 | `correctness`, `suspicious`, `pedantic` and `perf` for the eslint, typescript, unicorn, import, oxc and promise plugins                                                                                                                     |

oxlint only parses the `<script>` blocks of `.svelte` files and skips components without one, so the `agentic-guardrails` CLI covers `.svelte` files: file names, the 1000-line limit and markup or `<style>` comments, including `svelte-ignore`.

## Requirements

- SvelteKit 3 with TypeScript.
- The root lint config must enable oxlint's `import` plugin at the top level for `import/no-cycle` to build the module graph. The preset that `vp create vite:monorepo` installs does.

## Development

```sh
pnpm install
pnpm test        # builds, then lints tests/fixture with the real config
pnpm generate    # refreshes src/rule-catalog.ts from the bundled oxlint
```

Try the add-on locally from an app directory with `npx sv add file:<path-to-this-repo>`.
