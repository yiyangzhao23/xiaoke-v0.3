// Walks the real page through everything it can show, each state caused the
// way it comes about, with a stand-in for the paid service, and takes a still
// of each. Every part is a file of its own in checks/page/.
//
//   node checks/page.mjs OUT start|limit|download|talk|play|errors|keys|practise|learn|camera|draws|advanced|mouse|stops
//
// What has to be set in the environment stands in checks/lib/program.mjs.
// Not real here: the window picker (checks/lib/browser.mjs), the microphone (a
// silent one of Chromium's), and in some parts the answers named there.
import { mkdirSync, readdirSync } from "node:fs";
import { needs } from "./lib/program.mjs";
import { walk } from "./lib/walk.mjs";

const parts = readdirSync(new URL("page/", import.meta.url)).map((file) =>
  file.replace(".mjs", ""),
);
const [out, part] = process.argv.slice(2);
if (!parts.includes(part)) {
  console.error(`node checks/page.mjs OUT ${parts.join("|")}`);
  process.exit(2);
}
needs("DATA", "LIBRARIES");
mkdirSync(out, { recursive: true });

const { given, end, failed, code } = walk(out);
const { default: run } = await import(`./page/${part}.mjs`);
const began = Date.now();
try {
  await run(given);
} catch (e) {
  given.ok("the whole way", false, e.message.slice(0, 900));
} finally {
  await end();
}
console.log(
  part,
  failed() ? `${failed()} FAILED` : "all ok",
  Math.round((Date.now() - began) / 1000) + " s",
);
process.exit(code());
