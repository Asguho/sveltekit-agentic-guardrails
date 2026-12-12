import type { OrderTotal } from "#lib/entities/order/index.ts";

export type Customer = { readonly spent: OrderTotal };
