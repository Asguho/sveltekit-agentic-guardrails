export { readFile } from "node:fs/promises";
export { SECRET } from "$app/env/private";
export const database = () => import("drizzle-orm/libsql");
