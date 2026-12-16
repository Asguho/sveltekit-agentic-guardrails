export const expires = (now: number) => now + 300;
export const policy = { attempts: 10 };
export const third = (items: readonly number[]) => items[2] ?? -1;
export const limit = 10;
export type Third = (readonly [string, string, string])[2];
