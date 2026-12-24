// Prints a map of the source: every file with the sentence that it begins with.
//
//   npm run map                      all of it
//   npm run map body/src/arms        one folder
import { readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";

const all = ["cmd", "internal", "page", "body", "checks", "tools"];
const wanted = process.argv.slice(2);
const skipped = new Set(["node_modules", "dist", "testdata", "licences"]);

// The first sentence of the comment at the top of a file, on one line.
function says(path) {
  const lines = readFileSync(path, "utf8").split("\n");
  const from = lines.findIndex((l) => /^(\/\/ |\/\* |# [A-Z])/.test(l));
  if (from < 0 || from > 6) return "";
  const text = [];
  for (const line of lines.slice(from)) {
    if (!/^(\/\/|\/\*| \*|#|\s+\S)/.test(line)) break;
    text.push(line.replace(/^(\/\/|\/\*| \*|#)?\s*/, "").replace(/\*\/$/, ""));
  }
  const first = /^.*?[.:](?=\s|$)/.exec(text.join(" ").trim());
  return first ? first[0] : text[0].trim();
}

function show(folder, depth) {
  const inside = readdirSync(folder, { withFileTypes: true })
    .filter((f) => !skipped.has(f.name) && !f.name.startsWith("."))
    .sort((a, b) => a.isDirectory() - b.isDirectory());
  for (const f of inside) {
    const [path, before] = [join(folder, f.name), "  ".repeat(depth)];
    if (f.isDirectory()) {
      console.log(`${before}${f.name}/`);
      show(path, depth + 1);
    } else if (/^\.(ts|js|mjs|go|css)$/.test(extname(f.name))) {
      const line = f.name === "index.ts" ? "" : says(path);
      console.log(`${before}${f.name}${line && "  " + line}`);
    }
  }
}
for (const folder of wanted.length ? wanted : all) {
  console.log(`${folder}/`);
  show(folder, 1);
}
