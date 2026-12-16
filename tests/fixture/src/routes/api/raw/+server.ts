import { db } from "#lib/server/db/index.ts";

export const GET = (): Response => Response.json(db);
