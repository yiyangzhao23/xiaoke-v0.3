// Every line that is written down in body/data is understood to its last word: the
// movements, the moods and the pieces. And an entry that is wrong is named.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { read } from "../src/index.ts";
import { eachOf, isString, maybe } from "../src/json/index.ts";

const data = new URL("../data/", import.meta.url);
const json = (name) => JSON.parse(readFileSync(new URL(name, data), "utf8"));
const { moves, moods } = json("skills.json");

test("nothing is lost of a movement, a mood or a piece", () => {
  const all = [
    ...Object.keys(moves).map((name) => [name, { do: name }]),
    ...Object.entries(moves),
    ...Object.keys(moods).map((name) => [name, { mood: name }]),
    ...Object.entries(moods),
    ...readdirSync(new URL("pieces/", data)).map((file) => [
      file,
      json(`pieces/${file}`).line,
    ]),
  ];
  for (const [name, line] of all) {
    const { also: _, rare: __, ...own } = line;
    const { steps, mood, ignored } = read(own);
    assert.deepEqual(ignored, [], name);
    assert.ok(steps.length || mood, name);
  }
});

test("an entry of a file that is wrong is named, with its field", () => {
  const fields = { zh: isString, say: maybe(isString) };
  const table = (entry) => () => eachOf("a file", { nod: entry }, fields);
  assert.deepEqual(table({ zh: "点头" })(), { nod: { zh: "点头" } });
  assert.throws(table({ zh: 3 }), /a file, "nod": "zh" cannot be 3/);
  assert.throws(table({}), /"zh" cannot be left out/);
  assert.throws(table({ zh: "点头", sya: "" }), /"sya" that nobody reads/);
});

test("a name that is empty is only not understood", () => {
  assert.deepEqual(read({ face: { "": 1 } }).ignored, ['face ""']);
});
