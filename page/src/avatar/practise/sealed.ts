// Runs in a worker by itself: here she practises, and here runs a program that a
// model wrote. So it is sealed. Our server sends this file with a policy that
// lets it load nothing and reach nobody (internal/server), and before
// a program begins, all that is not the language itself is taken away. What comes
// out is one text of data. The page gives it a time and ends it afterwards
// (practise.ts), so nothing of one program is there for the next.
import {
  learn,
  rehearse,
  rehearsed,
  type Figure,
  type Learnt,
  type Worn,
} from "@xiaoke/body";

export type Job = {
  figure: Figure;
  things: Worn[];
  learnt: Learnt; // what she can call by its name
  line?: unknown; // a line as she writes it
  program?: string; // or a program that makes one
};
export type Came = {
  line: unknown; // what it was, or what the program made
  seconds: number;
  text: string; // what her body made of it
};

const language = new Set(
  (
    "Object Function Array Number parseFloat parseInt Infinity NaN undefined " +
    "Boolean String Symbol Date Promise RegExp Error AggregateError EvalError " +
    "RangeError ReferenceError SyntaxError TypeError URIError globalThis JSON " +
    "Math Intl ArrayBuffer Uint8Array Int8Array Uint16Array Int16Array " +
    "Uint32Array Int32Array Float32Array Float64Array Uint8ClampedArray " +
    "BigUint64Array BigInt64Array DataView Map BigInt Set WeakMap WeakSet " +
    "WeakRef Proxy Reflect Iterator decodeURI decodeURIComponent encodeURI " +
    "encodeURIComponent escape unescape eval isFinite isNaN constructor"
  ).split(" "),
);
function strip() {
  for (
    let at: object | null = globalThis;
    at && at !== Object.prototype;
    at = Object.getPrototypeOf(at)
  )
    for (const name of Reflect.ownKeys(at)) {
      if (typeof name === "string" && language.has(name)) continue;
      if (Reflect.deleteProperty(at, name)) continue;
      const { writable } = Reflect.getOwnPropertyDescriptor(at, name)!;
      if (writable) Reflect.set(at, name, undefined);
    }
}

// The walls are the server's. If they are not there, no program runs.
const walls = () =>
  fetch(self.location.href).then(
    () => false,
    () => true,
  );

// What a program can do: so far, say lines, one after the other.
function run(program: string): unknown {
  const lines: unknown[] = [];
  const verbs = { line: (line: unknown) => void lines.push(line) };
  new Function(...Object.keys(verbs), `"use strict";\n${program}`)(
    ...Object.values(verbs),
  );
  return lines.length === 1 ? lines[0] : { then: lines };
}

const answer = self.postMessage.bind(self) as (text: string) => void;
const { parse, stringify } = JSON;
self.onmessage = async ({ data }: MessageEvent<Job>) => {
  const { figure, things, program } = data;
  let { line } = data;
  learn(data.learnt);
  try {
    if (program !== undefined) {
      if (!(await walls())) throw new Error("the walls are missing");
      strip();
      // Only what can be written down counts.
      line = parse(stringify(run(program)) ?? "null");
    }
    const r = rehearse(figure, line, { things });
    const text = rehearsed(r);
    answer(stringify({ line, seconds: r.seconds, text } satisfies Came));
  } catch (e) {
    answer(stringify({ failed: String(e) }));
  }
};
