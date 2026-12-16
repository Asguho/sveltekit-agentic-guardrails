import { getRequestEvent as event } from "$app/server";
import { getRequestEvent } from "#lib/server/rpc.ts";
export const both = [event, getRequestEvent];
export { getRequestEvent as forwarded } from "$app/server";
export const dynamic = () => import("$app/server");
