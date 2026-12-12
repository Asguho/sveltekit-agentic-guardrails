import { db } from "#lib/server/db.ts";

export const loadCart = (): string[] => db.map((total) => String(total.cents));
