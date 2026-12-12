import { db } from "#lib/server/db.ts";

export const GET = (): Response => Response.json(db);
