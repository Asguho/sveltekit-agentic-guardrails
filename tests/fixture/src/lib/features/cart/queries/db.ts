import { db } from "#lib/server/db/index.ts";

export const loadCart = (): string[] => db.map((total) => String(total.cents));
