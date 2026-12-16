import { query as read } from "#lib/server/rpc.ts";

async function loadCart() {
  return await Promise.resolve(1);
}
const add = async () => await Promise.resolve(1);
export function calculate() {
  return 1;
}
export const total = read(async () => (await loadCart()) + (await add()) + calculate());
