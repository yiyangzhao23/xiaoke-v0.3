// The smallest pieces of a line: a word as it is looked up, and a number.

// A word without what does not count: capitals, spaces and signs.
export const plain = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9一-鿿]/g, "");
// A number, also one that is written as text; nothing for anything else.
export const number = (v: unknown): number | undefined => {
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
};
// What she has or does now, or did last, is a word like any other: it stands
// for that, and what is written beside it changes only so much.
export const present = /\b(now|stays?|keep|same)\b|现在|保持/i;
