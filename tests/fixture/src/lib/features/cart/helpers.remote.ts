import { query as read } from "#lib/server/rpc.ts";

async function loadCart() {
  return await Promise.resolve(1);
}
const add = async () => await Promise.resolve(2);
export function calculate() {
  return 3;
}
export const total = read(async () => (await loadCart()) + (await add()) + calculate());
