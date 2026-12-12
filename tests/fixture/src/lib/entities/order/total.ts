export type OrderTotal = { readonly cents: number };

export const orderTotal = (lines: readonly number[]): OrderTotal => ({
  cents: lines.reduce((sum, line) => sum + line, 0),
});
