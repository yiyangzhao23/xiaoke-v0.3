// Keeps the source easy to find one's way in. It fails if
//   - a file is longer than 300 lines (tests and checks: 400);
//   - a folder of body/src or page/src reaches past another folder's index.ts,
//     or into a folder that stands above it in the order below;
//   - TypeScript steps around its types: any, @ts-ignore, "as unknown as";
//   - a Go package imports one that stands above it.
//
//   node checks/structure.mjs
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

// From the bottom up: a folder may use those before it, never those after it.
const order = {
  "body/src": [
    ...["maths", "json", "score", "timing", "figure", "wears", "room", "items"],
    ...["language", "view", "legs", "face", "posture", "arms", "motion"],
    ...["weight", "rehearsal", "three-vrm"],
  ],
  "page/src": [
    ...["texts", "program", "sound", "share", "place", "avatar", "talk"],
    ...["screens", "panel", "app"],
  ],
};
// Go packages in layers; those of one layer do not know each other.
const layers = [
  [
    "account",
    "book",
    "desktop",
    "keystore",
    "recognizer",
    "sound",
    "tool",
    "wire",
  ],
  ["provider", "ear", "fetch"],
  ["companion", "compose", "spend"],
  ["act", "mind", "settings"],
  ["world"],
  ["talk"],
  ["server"],
];
const longest = { source: 300, test: 400 };

const wrong = [];
const files = ["body", "checks", "cmd", "internal", "page", "tools"]
  .flatMap((top) =>
    readdirSync(top, { recursive: true }).map((f) => join(top, f)),
  )
  .concat(readdirSync("."))
  .filter((f) => /\.(ts|mjs|js|css|go|py)$/.test(f))
  .filter((f) => !/node_modules\/|^page\/dist\/|messages\.ts$/.test(f));

for (const file of files) {
  const text = readFileSync(file, "utf8");
  const lines = text.split("\n").length - 1;
  const test = /(^|\/)(test|checks|testdata)\/|_test\.go$/.test(file);
  const most = longest[test ? "test" : "source"];
  if (lines > most) wrong.push(`${file}: ${lines} lines, at most ${most}`);
  if (file.endsWith(".ts")) typescript(file, text);
  if (file.startsWith("internal/") && file.endsWith(".go")) go(file, text);
}

function typescript(file, text) {
  text.split("\n").forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, "");
    if (/(:|<|\bas)\s*any\b/.test(code) || /as unknown as|@ts-/.test(line))
      wrong.push(`${file}:${i + 1}: steps around the types: ${line.trim()}`);
  });
  const root = Object.keys(order).find((r) => file.startsWith(r + "/"));
  if (!root) return;
  const own = file.slice(root.length + 1).split("/");
  for (const [, to] of text.matchAll(/from\s+"(\.[^"]+\.ts)"/g)) {
    const path = normalize(join(dirname(file), to)).slice(root.length + 1);
    const [folder, ...rest] = path.split("/");
    if (own.length === 1 || folder === own[0]) continue;
    const [here, there] = [own[0], folder].map((f) => order[root].indexOf(f));
    if (here < 0) wrong.push(`${file}: ${own[0]} has no place in the order`);
    else if (there < 0 || there > here)
      wrong.push(`${file}: ${own[0]} stands below ${folder}`);
    if (rest.join("/") !== "index.ts")
      wrong.push(`${file}: goes past ${folder}/index.ts to ${rest.join("/")}`);
  }
}

function go(file, text) {
  const own = file.split("/")[1];
  const layer = (name) => layers.findIndex((l) => l.includes(name));
  if (layer(own) < 0) wrong.push(`${file}: ${own} has no layer`);
  for (const [, to] of text.matchAll(/"xiaoke\/internal\/([^"/]+)[^"]*"/g))
    if (to !== own && layer(to) >= layer(own))
      wrong.push(`${file}: ${own} stands below ${to}`);
}

for (const line of wrong) console.error(line);
console.log(
  wrong.length
    ? `${wrong.length} things are not in order`
    : `${files.length} files are in order`,
);
process.exitCode = wrong.length ? 1 : 0;
