import { loadCart } from "#lib/features/cart/server/index.ts";

export const GET = (): Response => Response.json(loadCart());
