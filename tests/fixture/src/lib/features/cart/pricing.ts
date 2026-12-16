import { orderTotal } from "#lib/entities/order/index.ts";
import { discount } from "#lib/entities/order/discount.ts";
import { db } from "#lib/server/db/index.ts";

export const price = orderTotal([discount, db.length]);
