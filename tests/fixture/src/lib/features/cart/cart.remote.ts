import { query } from "#lib/server/rpc.ts";
import { loadCart } from "./queries/db";

export const getCart = query(() => loadCart());
