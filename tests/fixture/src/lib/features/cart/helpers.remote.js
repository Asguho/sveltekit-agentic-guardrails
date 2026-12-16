import * as rpc from "#lib/server/rpc.ts";

const helper = function () {
  return 1;
};
export const getCart = rpc.query(() => helper());
