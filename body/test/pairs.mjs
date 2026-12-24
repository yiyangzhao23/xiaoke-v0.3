// Every movement of her book, alone and cut short by any other, a share of them at a
// time: node runs the files that ask for it beside each other.
import assert from "node:assert/strict";
import { test } from "node:test";
import { book } from "../src/index.ts";
import { watch, wrong } from "./watch.mjs";

export const pairs = (part, of) =>
  test(`no hand goes through her, no joint jumps, no foot slides, ${part + 1} of ${of}`, () => {
    const found = [];
    book.forEach((a, i) => {
      if (i % of !== part) return;
      for (const b of [undefined, ...book])
        for (const cut of b ? [0.25, 0.7] : [0]) {
          const lines = [{ at: 0, line: { do: a.name } }];
          if (b) lines.push({ at: cut, line: { do: b.name } });
          const worst = watch(lines, { seconds: 3.4 });
          if (wrong(worst))
            found.push({ first: a.name, then: b?.name, cut, ...worst });
        }
    });
    assert.deepEqual(found, []);
  });
