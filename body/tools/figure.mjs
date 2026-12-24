// What a figure has on it, as she will know it: the map, the words for her
// page, and the pieces the file gives no name. For writing the notes of a
// figure (body/data/figures.json), and for comparing them with pictures of it.
//   node body/tools/figure.mjs FIGURE.vrm [--pieces | --words] [--pictures DIR [--views "turn,low,high ..."]]
// PW_EXECUTABLE names another Chromium than that of Playwright, and
// SOFTWARE=1 draws without the graphics card.
import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf("--" + name);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const pictures = option("pictures");
// Degrees around her, and which part of her height from 0 to 1.
const views = (
  option("views") ??
  "0,0,1 90,0,1 180,0,1 270,0,1 0,.68,1 60,.68,1 300,.68,1 0,.35,.7 20,0,.28"
)
  .split(" ")
  .map((v) => v.split(",").map(Number));
const loose = args.includes("--pieces");
const only = args.includes("--words");
const figure = await readFile(args.find((a) => !a.startsWith("--")));

const page = `<!doctype html><body style="margin:0"><div id="her" style="width:900px;height:900px"></div>
<script type="module">
import { createStage } from "/page/src/avatar/stage.ts";
import * as body from "/body/src/three-vrm/index.ts";
import * as core from "/body/src/index.ts";
const stage = createStage(document.getElementById("her"));
const bytes = await (await fetch("/figure.vrm")).arrayBuffer();
await stage.load(Promise.resolve(bytes));
Object.assign(window, { lab: { stage, body, core, bytes } });
</script>`;
const server = await createServer({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  configFile: false,
  publicDir: false,
  logLevel: "error",
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  plugins: [
    {
      name: "figure",
      configureServer: (s) =>
        void s.middlewares.use((request, response, next) => {
          if (request.url === "/figure.vrm") return void response.end(figure);
          if (request.url !== "/") return next();
          response.setHeader("Content-Type", "text/html");
          s.transformIndexHtml("/", page).then((h) => response.end(h), next);
        }),
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.PW_EXECUTABLE || undefined,
  args: [
    "--ignore-gpu-blocklist",
    ...(process.env.SOFTWARE
      ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
      : ["--use-gl=angle", "--use-angle=gl-egl"]),
  ],
});
try {
  const tab = await browser.newPage({
    viewport: { width: 900, height: 900 },
    deviceScaleFactor: 2,
  });
  const broken = new Promise((_, no) => tab.on("pageerror", no));
  await tab.goto(server.resolvedUrls.local[0]);
  const ready = tab.waitForFunction(() => window.lab, null, { timeout: 40000 });
  await Promise.race([ready, broken]);
  const found = await tab.evaluate(async () => {
    const { stage, body, core, bytes } = window.lab;
    const begun = performance.now();
    const apart = body.piecesOf(stage.model);
    const { pieces } = apart;
    const ms = Math.round(performance.now() - begun);
    const notes = await body.notesFor(bytes);
    const map = core.mapFigure(apart, notes);
    const bare = core.describeFigure(core.mapFigure(apart));
    const words = core.describeFigure(map);
    const names = new Set(pieces.flatMap((p) => p.names));
    const lost = notes.flatMap((n) => n.of ?? []).filter((n) => !names.has(n));
    return { ...apart, ms, map, words, bare, notes: notes.length, lost };
  });
  if (loose) console.log(JSON.stringify(found));
  else if (only) console.log(found.words);
  else {
    const at = (t) => t.at.map((x) => x.toFixed(2)).join(" ");
    for (const t of found.map.things)
      console.log(
        `${t.part ? "part " : "     "}${t.thing} ${t.on} ${t.side} ${t.unit ? t.count + t.unit + (t.sure ? "" : "?") : "-"} [${at(t)}] ${t.size.toFixed(2)} ${t.colours.join(" ")}`,
      );
    const none = new Map();
    for (const u of found.map.unnamed) {
      const key = `${u.names.slice(0, 2).join(" / ")} on ${u.on}`;
      const had = none.get(key) ?? { ...u, pieces: 0 };
      none.set(key, { ...had, pieces: had.pieces + 1 });
    }
    console.log("\nwithout a name:");
    for (const [key, u] of none)
      console.log(
        `  ${key}: ${u.pieces}, ${u.size.toFixed(2)} ${u.colours.join(" ")}`,
      );
    console.log(`\nfrom the file alone: ${found.bare}`);
    if (found.notes) console.log(`\nwith its notes: ${found.words}`);
    if (found.lost.length)
      console.log(`\nnotes about nothing: ${found.lost.join(" ")}`);
    console.log(`\n${found.pieces.length} pieces, ${found.ms} ms`);
  }
  if (pictures) {
    await mkdir(pictures, { recursive: true });
    const tall = Math.max(...found.pieces.map((p) => p.high[1])) * 1.03;
    for (const [turn, low, high] of views) {
      const url = await tab.evaluate(
        ({ turn, low, high }) => {
          const { stage } = window.lab;
          stage.inspect([low, high], turn);
          stage.draw(1000);
          const c = document.querySelector("#her canvas");
          const sheet = document.createElement("canvas");
          [sheet.width, sheet.height] = [c.width, c.height];
          const pen = sheet.getContext("2d");
          pen.fillStyle = "#4a4570";
          pen.fillRect(0, 0, c.width, c.height);
          pen.drawImage(c, 0, 0);
          return sheet.toDataURL("image/png");
        },
        { turn, low: low * tall, high: high * tall },
      );
      await writeFile(
        `${pictures}/${turn}-${low}-${high}.png`,
        Buffer.from(url.split(",")[1], "base64"),
      );
    }
  }
} finally {
  await browser.close();
  await server.close();
}
