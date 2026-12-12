import { loadCart } from "#lib/features/cart/server/index.ts";

export const load = (): { readonly cart: string[] } => ({ cart: loadCart() });
