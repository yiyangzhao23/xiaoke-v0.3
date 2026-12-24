// Where JSON gets its types. TypeScript only knows that a file has "lists of
// numbers"; here each entry is looked at when the program starts. If one is not as
// its type says, or has a field that nobody reads, an error names the file, the
// entry and the field. What the files mean is told where they are used:
// language/book/data.ts and items/belongings.ts.
import type { Vec } from "../maths/index.ts";

// A question about a value, and what is known of it when the answer is yes.
export type Is<T> = (value: unknown) => value is T;
// One such question for every field of a type.
export type Fields<T> = { readonly [K in keyof T]-?: Is<T[K]> };

export const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
export const isString: Is<string> = (v) => typeof v === "string";
export const isNumber: Is<number> = (v) => typeof v === "number";
export const isFlag: Is<boolean> = (v) => typeof v === "boolean";

// Whether it is a list of exactly so many numbers.
export const numbers = (v: unknown, count: number): v is number[] =>
  Array.isArray(v) && v.length === count && v.every(isNumber);
export const isVec = (v: unknown): v is Vec => numbers(v, 3);

// A field that may be left out.
export const maybe =
  <T>(is: Is<T>): Is<T | undefined> =>
  (v): v is T | undefined =>
    v === undefined || is(v);
// One of these words and no other.
export const oneOf =
  <T extends string>(words: readonly T[]): Is<T> =>
  (v): v is T =>
    words.some((word) => word === v);
export const listOf =
  <T>(is: Is<T>): Is<T[]> =>
  (v): v is T[] =>
    Array.isArray(v) && v.every(is);
// An object with these fields and no others.
export const objectOf =
  <T>(fields: Fields<T>): Is<T> =>
  (v): v is T =>
    !wrongIn(v, fields);

// What is wrong with an object, in words; nothing if it is as it should be.
function wrongIn<T>(v: unknown, fields: Fields<T>): string | undefined {
  if (!isObject(v)) return "is not an object";
  const asks = new Map<string, (v: unknown) => boolean>(Object.entries(fields));
  for (const name of Object.keys(v))
    if (!asks.has(name)) return `has a field "${name}" that nobody reads`;
  for (const [name, is] of asks)
    if (!is(v[name]))
      return `"${name}" cannot be ${JSON.stringify(v[name]) ?? "left out"}`;
  return undefined;
}

// The value itself with its type, or an error that says where it is wrong.
export function checked<T>(where: string, v: unknown, fields: Fields<T>): T {
  const is = objectOf(fields);
  if (is(v)) return v;
  throw new Error(`${where}: ${wrongIn(v, fields)}`);
}
// The same for a table: an object whose entries all have these fields.
export function eachOf<T>(
  where: string,
  v: unknown,
  fields: Fields<T>,
): Record<string, T> {
  const is = (table: unknown): table is Record<string, T> => {
    if (!isObject(table)) throw new Error(`${where}: is not an object`);
    for (const [name, entry] of Object.entries(table))
      checked(`${where}, "${name}"`, entry, fields);
    return true;
  };
  if (is(v)) return v;
  throw new Error(`${where}: cannot be read`);
}
