import { expect, test } from "vite-plus/test";

import { filenameViolation } from "../src/filenames.ts";

test.each([
  "app.d.ts",
  "hooks.server.ts",
  "hooks.client.ts",
  "service-worker.ts",
  "params/integer.ts",
  "params/fruit_kind.ts",
  "routes/+page.svelte",
  "routes/+layout.svelte",
  "routes/+error.svelte",
  "routes/+page@.svelte",
  "routes/(app)/+layout@(app).svelte",
  "routes/+page.ts",
  "routes/+layout.server.ts",
  "routes/api/health/+server.ts",
  "routes/blog/[slug]/+page.svelte",
  "routes/docs/[...path]/+page.svelte",
  "routes/[[lang]]/about-us/+page.svelte",
  "routes/items/[id=integer]/+page.svelte",
  "routes/(marketing)/pricing/+page.svelte",
  "routes/shop/product-[id=integer]/+page.svelte",
  "routes/api/[name].json/+server.ts",
  "routes/sitemap.xml/+server.ts",
  "routes/[x+2e]well-known/+server.ts",
  "routes/emoji/[u+d83e][u+dd2a]/+page.svelte",
  "routes/[[lang]]/[from]-[to]/+page.svelte",
  "routes/blog/PostCard.svelte",
  "lib/server/rpc.ts",
  "lib/features/shopping-cart/index.ts",
  "lib/features/shopping-cart/cart.remote.ts",
  "lib/features/shopping-cart/cart-store.svelte.ts",
  "lib/features/shopping-cart/clock.adapter.svelte.ts",
  "lib/features/shopping-cart/server/db.ts",
  "lib/features/shopping-cart/components/CartLine.svelte",
  "lib/features/shopping-cart/components/Cart2.svelte",
  "lib/shared/format-date.test.ts",
  "lib/shared/counter.svelte.test.ts",
])("accepts %s", (file) => {
  expect(filenameViolation(file)).toBeUndefined();
});

test.each([
  ["lib/features/cart/components/cart-line.svelte", "'CartLine.svelte'"],
  ["lib/features/cart/components/cart_line.svelte", "'CartLine.svelte'"],
  ["lib/shared/formatDate.ts", "'format-date.ts'"],
  ["lib/shared/FormatDate.svelte.ts", "'format-date.svelte.ts'"],
  ["lib/shared/date_utils.ts", "'date-utils.ts'"],
  ["lib/shared/date.utils.ts", "'date-utils.ts'"],
  ["lib/features/userProfile/index.ts", "'user-profile'"],
  ["lib/features/Cart/index.ts", "'cart'"],
  ["routes/About/+page.svelte", "'about'"],
  ["routes/shop/Product-[id]/+page.svelte", "'product-[id]'"],
  ["routes/api/[name].JSON/+server.ts", "'[name].json'"],
  ["routes/(Marketing)/+layout.svelte", "'(marketing)'"],
  ["routes/blog/[slug/+page.svelte", "'[slug"],
  ["lib/[id]/index.ts", "'id'"],
  ["params/integer-id.ts", "'integer_id.ts'"],
  ["lib/shared/+page.svelte", "not a SvelteKit route file"],
  ["routes/+page.server.svelte", "not a SvelteKit route file"],
  ["routes/+error.ts", "not a SvelteKit route file"],
  ["routes/+component.svelte", "not a SvelteKit route file"],
])("rejects %s", (file, expected) => {
  expect(filenameViolation(file)).toContain(expected);
});
