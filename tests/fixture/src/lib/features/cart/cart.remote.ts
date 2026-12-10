import { query } from "#lib/server/rpc.ts";
import { loadCart } from "./server/db";

export const getCart = query(() => loadCart());
