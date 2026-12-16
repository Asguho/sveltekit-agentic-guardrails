# @asguho/sveltekit-agentic-guardrails

Set up a SvelteKit 3 app where agents build features through typed remote functions. Vite+ checks the architecture, and the optional passwordless add-on makes those functions require a session by default.

## Start a new app

Use Node.js 22.18+ and [Vite+](https://viteplus.dev) with pnpm 11. Skip the scaffold if you already have a minimal TypeScript app in a Vite+ workspace.

```sh
vp create vite:monorepo --directory my-workspace --package-manager pnpm
cd my-workspace
vp create svelte -- web --template minimal --types ts --no-add-ons
cd apps/web
```

If the generated app's `vite.config.ts` wraps its plugins in `lazyPlugins(() => [...])`, change that to `plugins: [...]` and remove the unused `lazyPlugins` import. Keep the existing plugin entries. The Tailwind add-on in Svelte CLI 1.9 expects an array.

Run the add-ons in this order from the app directory. The two scoped commands require public npm releases. [Use the local builds](#use-the-local-builds) while developing the add-ons.

```sh
npx sv add tailwindcss="plugins:none"
npx sv add drizzle="database:sqlite+client:libsql"
npx sv add @asguho/sveltekit-agentic-guardrails
npx sv add @asguho/passwordless-auth
```

1. **Tailwind CSS** supplies the styles for the generated forms. The CLI calls this add-on `tailwindcss`.
2. **Drizzle** creates the database client, schema and scripts. For PostgreSQL, replace the second command with `npx sv add drizzle="database:postgresql+client:postgres.js+docker:yes"` and start the database with `docker compose up -d`.
3. **Guardrails** enables remote functions, creates `src/lib/server/rpc.ts` and adds the architecture checks and agent instructions. You can stop here for an app without authentication.
4. **Passwordless auth** adds email sign-in and session management. It upgrades the guardrails RPC module in place and re-exports its tables from the existing Drizzle schema. The generated app expects a Node.js server at the root URL.

For a fresh SQLite app, the same setup fits in one command after publication.

```sh
npx sv add tailwindcss="plugins:none" drizzle="database:sqlite+client:libsql" \
  @asguho/sveltekit-agentic-guardrails @asguho/passwordless-auth
```

### Use the local builds

From `apps/web`, run this block in place of the four commands above. Clone [passwordless-auth](https://github.com/Asguho/passwordless-auth) alongside this repository and adjust both checkout paths as needed.

```sh
GUARDRAILS="$HOME/Github/sveltekit-agentic-guardrails"
AUTH="$HOME/Github/passwordless-auth"
for repo in "$GUARDRAILS" "$AUTH"; do
  (cd "$repo" && pnpm install --frozen-lockfile && pnpm build)
done

npx sv add tailwindcss="plugins:none" drizzle="database:sqlite+client:libsql" \
  "file:$GUARDRAILS" "file:$AUTH" --no-install --package-manager pnpm

for dir in . ../..; do
  (cd "$dir" && pnpm pkg set \
    'devDependencies["@asguho/sveltekit-agentic-guardrails"]'="file:$GUARDRAILS")
done
```

The root lint config and the app check script both need guardrails installed. The auth add-on copies source files and needs no runtime dependency on the add-on package. Keep the absolute paths local. For a shared project, use a packed guardrails archive with relative paths or a published version.

### Run and verify

Check `DATABASE_URL` in the app's `.env` first. Use `db:push` only with a fresh development database. For an existing database, generate and review a migration before applying it.

```sh
vp install
vp run db:push
vp dev
```

Open `/login` and enter an email address. With both delivery settings blank in development, the terminal prints a six-digit code. Enter it at `/otp`, then sign out from `/profile`. Visiting `/profile` again should take you to `/login`. Configure [email delivery](https://github.com/Asguho/passwordless-auth#email-delivery) before deploying.

Run the workspace checks from the root after scaffolding and after agent changes.

```sh
cd ../..
vp fmt
vp run ready
```

The Vite+ template's `ready` script runs `vp check`, package checks, tests and builds. Passwordless auth includes RPC tests that exercise anonymous calls and session changes. For a faster app-only check, run `vp run check` inside `apps/web`.

## Write a feature with authentication

In `src/lib/features/account/account.remote.ts`, import the protected helpers from the existing RPC module. The server supplies the user.

```ts
import { query } from "#lib/server/rpc.ts";

export const myEmail = query((user) => user.email);
```

Re-export the query from the feature's `index.ts`. Check ownership on every resource read or write. With a validation schema the handlers receive `(data, user)` for queries and commands and `(data, issue, user)` for forms. Reserve `publicQuery`, `publicCommand` and `publicForm` for operations that anonymous visitors may perform. Only prerender public data.

Review existing remote functions before adding auth. The installer stops if you already customized the RPC policy. Running guardrails again preserves the installed policy. The generated `AGENTS.md` records this convention for future changes.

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

The preset permits the Tailwind layout's `./layout.css` import and the Drizzle client's schema namespace import. Guardrails adds braces around the generated database configuration checks.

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

oxlint only parses the `<script>` blocks of `.svelte` files and skips components without one, so the `agentic-guardrails` CLI covers `.svelte` files including file names, the 1000-line limit and markup or `<style>` comments, including `svelte-ignore`.

## Requirements

- SvelteKit 3 with TypeScript and Svelte 5 in runes mode.
- The root lint config must enable oxlint's `import` plugin at the top level for `import/no-cycle` to build the module graph. The preset that `vp create vite:monorepo` installs does.

## Development

```sh
pnpm install
pnpm test        # builds, then lints tests/fixture with the real config
pnpm generate    # refreshes src/rule-catalog.ts from the bundled oxlint
```

See the [local setup](#use-the-local-builds) to test both add-ons together.
