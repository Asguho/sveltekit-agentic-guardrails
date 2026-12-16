# @asguho/sveltekit-agentic-guardrails

Set up a SvelteKit 3 app where agents build features through typed remote functions. Vite+ checks the architecture, and the optional passwordless add-on makes those functions require a session by default.

## Test both local add-ons

Clone `passwordless-auth` alongside this checkout. From this directory, install both repositories once and run the demo.

```sh
pnpm install --frozen-lockfile
pnpm --dir ../passwordless-auth install --frozen-lockfile
pnpm run demo
```

Each run builds both local add-ons and creates a fresh Git repository in `.demo/web-*/`. It applies Tailwind, Drizzle with SQLite, guardrails and passwordless auth in order. The auth installer adds `better-result`, JWTs and email codes. The generator checks the headless install first, then copies the reference UI from the auth repository’s `demo/src/`. The script creates an isolated signing key and SQLite database, then checks the workspace, runs the generated tests, builds the app and exercises sign-in against a disposable database.

Run `pnpm dev` in the printed `apps/web` directory and open `/login`. Read the code in the terminal. First-time users enter a name at `/register` before an account is created. The generated app’s `AGENTS.md` includes both sets of instructions.

Edit the add-on sources or templates and rerun `pnpm run demo`. Previous directories and their local edits are preserved. Each workspace links to this checkout’s guardrails package, so its lint rules follow the latest build. The generated dependency graph is pinned in `scripts/demo/pnpm-lock.yaml`. When changing dependencies, run `pnpm run demo --update-lock` and review the lockfile after the checks pass.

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
3. **Guardrails** installs Zod 4 for validation, enables remote functions, creates `src/lib/server/rpc.ts` and adds the architecture checks and agent instructions. You can stop here for an app without authentication.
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

The auth add-on installs RPCs only. Build your pages using `#lib/features/auth/index.ts` and configure redirect destinations in `src/lib/server/auth-routes/index.ts`. Run `pnpm run demo` in the guardrails checkout to try the reference pages. Implement [email delivery](https://github.com/Asguho/passwordless-auth#email-delivery) before deploying.

Run the workspace checks from the root after scaffolding and after agent changes.

```sh
cd ../..
vp fmt
vp run ready
```

The Vite+ template's `ready` script runs `vp check`, package checks, tests and builds. Passwordless auth includes RPC tests that exercise anonymous calls and session changes. For a faster app-only check, run `vp run check` inside `apps/web`.

## Request context

Without the auth add-on, use `query(handler)` without input and `query({ input: schema }, handler)` with validation. The same signatures apply to `form` and `command`. The generated RPC helpers pass request context as the last handler argument. Destructure `cookies`, `request`, `locals`, `getClientAddress` or `fetch`. Queries can read cookies. Forms and commands can also write them. Hooks receive `event` directly. Pass the fields you need to helpers. Guardrails reserves `getRequestEvent()` for `src/lib/server/rpc.ts`.

```ts
import { query } from "#lib/server/rpc.ts";

export const theme = query(({ cookies }) => cookies.get("theme") ?? "light");
```

## Write a feature with authentication

In `src/lib/features/account/account.remote.ts`, import the protected helpers from the existing RPC module. The server supplies the user.

```ts
import { query } from "#lib/server/rpc.ts";

export const myEmail = query({ access: "authenticated" }, ({ user }) => user.email);
```

Re-export the query from the feature's `index.ts`. Check ownership on every resource read or write. With input, use `(data, { user })` and destructure `issue` alongside `user` for form field errors. The passwordless add-on requires explicit access on every query, form and command. Use `access: "authenticated"` to require sign-in. Use `access: "public"` for anonymous entry points or `access: (user) => canAccess(user.id)` for additional checks. Only prerender public data.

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
| `src/lib/server`             | `rpc.ts` and reusable infrastructure grouped by capability               | entities, shared                   |

Feature and entity index files only re-export symbols from other modules, including the feature’s `server/index.ts`. Infrastructure entry points such as `src/lib/server/db/index.ts` may initialize clients.

Features and entities are slices: a slice never imports a sibling, and everything else reaches it through its `index.ts`. A feature's `server/` folder is reached from its own `*.remote.ts` files, and from `+server.ts` endpoints and `hooks.server.ts` through `server/index.ts`.

Start with the feature that owns the behavior. Keep sign-in workflows, cookie settings and OTP delivery in `features/auth/server/`. Move a business concept into a pure entity once multiple features use it. Reserve `shared/` for browser-safe UI and utilities usable in unrelated apps. Lint rejects imports of Node built-ins, private environment modules, `$app/server` and Drizzle in shared modules and entities.

Group reusable server infrastructure under `src/lib/server/<capability>/`. Only `rpc.ts` lives at the server root. Each capability exposes its public API through `index.ts`. For example, an auth feature imports `jwtCookies` from `#lib/server/jwt/index.ts` and supplies its own cookie policy.

Keep feature database imports in `src/lib/features/<feature>/queries/`. Re-export required tables and result helpers from `src/lib/server/db/index.ts` so consumers can import them alongside `db`. Only the same feature’s remote functions and server code can call these queries.

Start a slice with the scaffolder, which writes files that already pass every rule:

```sh
vp exec agentic-guardrails new feature shopping-cart   # index.ts, a component, a remote query and server/index.ts
vp exec agentic-guardrails new entity order            # model.ts and an index.ts re-export
```

## What the add-on changes

| File                               | Change                                                                                                                                                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/<app>/vite.config.ts`        | Enables `experimental.remoteFunctions` and `compilerOptions.experimental.async` through the official `experimental` add-on, and forces runes mode (`compilerOptions.runes`) outside `node_modules`, replacing a missing or `false` `runes` option |
| root `vite.config.ts`              | Adds `...guardrails({ app: "apps/<app>" })` to `lint.overrides` and turns on `typeAware` and `typeCheck`                                                                                                                                          |
| `src/lib/server/rpc.ts`            | Adds request context to `query`, `command` and `form` and re-exports `prerender`. Preserves custom implementations.                                                                                                                               |
| `src/lib/index.ts`, `src/app.d.ts` | Removes the template's comment-only barrel and the template's own `app.d.ts` comments; other comments are kept                                                                                                                                    |
| app `package.json`                 | `check` runs `svelte-check --fail-on-warnings` and `agentic-guardrails`                                                                                                                                                                           |
| root `package.json`                | Adds this package and runs `vp run -r check` in `ready`                                                                                                                                                                                           |
| `AGENTS.md`, `CLAUDE.md`           | Documents the architecture and rules for agents                                                                                                                                                                                                   |

The preset permits the Tailwind layout's `./layout.css` import and the Drizzle client's schema namespace import. Guardrails adds braces around the generated database configuration checks.

## Rules

| Rule                                                              | Enforces                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `guardrails/no-server-load`                                       | No `+page.server.ts` or `+layout.server.ts`                                                                                                                                                                                                                                   |
| `eslint/no-magic-numbers`                                         | Name numeric constants, including object property values. Allows `-1`, `0`, `1`, array indexes and type indexes.                                                                                                                                                              |
| `eslint/no-restricted-imports`                                    | Remote function helpers come from `#lib/server/rpc.ts`, not `$app/server`                                                                                                                                                                                                     |
| `guardrails/remote-exports`                                       | Keep `*.remote.ts` and `*.remote.js` for imports, types and direct exports of `query`, `form`, `command` or `prerender` from `#lib/server/rpc.ts`. Move standalone helpers to the feature's `server/` folder and database access to `queries/`.                               |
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
