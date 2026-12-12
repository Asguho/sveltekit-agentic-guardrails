import { loadCart } from "#lib/features/cart/server/index.ts";
import { db } from "#lib/server/db.ts";

export const ready = (): number => db.length + loadCart().length;
