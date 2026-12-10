export const AGENTS_HEADING = "## Architecture guardrails";

export const agentsSection = `${AGENTS_HEADING}

This app is linted by \`@asguho/sveltekit-agentic-guardrails\`. Every lint error states the fix: apply it instead of working around it. Rules cannot be disabled from code, because comments are not allowed, so \`oxlint-disable\`, \`@ts-ignore\` and \`svelte-ignore\` are unavailable. Rule changes go through the root \`vite.config.ts\` and need human review.

### Layout

\`\`\`
src/
  routes/                          thin: compose features, no business logic
  lib/
    features/<feature>/
      index.ts                     the feature's only public API
      <name>.remote.ts             remote functions: query, form, command, prerender
      server/                      server-only code, imported only by this feature's *.remote.ts
      components/
      <name>.adapter.svelte.ts     the only place for $effect
    shared/                        feature-agnostic code, never imports features
    server/rpc.ts                  remote function helpers, import these instead of $app/server
\`\`\`

### Rules

- **Data loading:** no \`+page.server.ts\` or \`+layout.server.ts\`. Define remote functions with the helpers from \`#lib/server/rpc.ts\` in a feature's \`*.remote.ts\` and \`await\` them in components.
- **Feature isolation:** a feature never imports another feature. Routes compose features through props and snippets. Outside a feature, import it only through \`#lib/features/<feature>/index.ts\`. \`#lib\` imports resolve through package.json \`imports\`, so always write the file extension.
- **Reactivity:** no \`$effect\`, \`onMount\`, \`onDestroy\`, \`beforeUpdate\` or \`afterUpdate\`. Use \`$derived\`, function bindings (\`bind:value={get, set}\`), event handlers and \`{@attach}\`. Only \`*.adapter.svelte.ts\` files may synchronize with external systems.
- **Element size:** no \`ResizeObserver\`. Use dimension bindings (\`bind:clientWidth\`, \`bind:clientHeight\`, \`bind:offsetWidth\`, \`bind:offsetHeight\`, \`bind:contentRect\`, \`bind:contentBoxSize\`, \`bind:borderBoxSize\`, \`bind:devicePixelContentBoxSize\`), and \`innerWidth\`/\`innerHeight\` from \`svelte/reactivity/window\` for the window.
- **No classes:** write factory functions that return objects, with getters over \`$state\` for reactive values.
- **No comments:** if code needs explaining, rename, extract a function or encode the rule in types. If a comment would justify a workaround, fix the root cause. Config files are exempt.
- **File names:** components are PascalCase (\`CartLine.svelte\`); modules are kebab-case with SvelteKit suffixes (\`cart-store.svelte.ts\`, \`cart.remote.ts\`, \`clock.adapter.svelte.ts\`); directories are kebab-case, plus \`[param]\`, \`[[optional]]\`, \`[...rest]\`, \`[param=matcher]\` and \`(group)\` in routes; \`+\` files only in \`src/routes\`; param matchers in \`src/params\` are lowercase identifiers.
- **File size:** at most 1000 lines per \`.ts\` or \`.svelte\` file. Split by responsibility.
- **Strictness:** no import cycles; oxlint's correctness, suspicious, pedantic and perf rules are errors, including type-aware rules.

### Verify

- \`vp check\` from the repository root: format, lint, type-aware lint and type check.
- \`vp run check\` in this app: svelte-check with warnings as errors, plus the \`.svelte\` markup checks.
`;
