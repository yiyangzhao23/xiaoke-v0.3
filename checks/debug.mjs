// The developer's panel through the built page: without ?debug nothing of it is
// loaded or sent; with it, what it shows adds up to the program's books. The
// paid service is a stand-in.
//
//   node checks/debug.mjs [OUT]
//
// The environment is explained in lib/program.mjs. With OUT it keeps pictures
// there; they show the figure and are never for git.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { card, fakeMic, open, visit } from "./lib/browser.mjs";
import { fakeKey, fakeOpenRouter } from "./lib/fake-openrouter.mjs";
import { press, say, turned } from "./lib/player.mjs";
import { program } from "./lib/program.mjs";
import { tally } from "./lib/tally.mjs";
import { until } from "./lib/time.mjs";

const [out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true, mode: 0o700 });
const { ok, code } = tally();
const service = await fakeOpenRouter({
  cost: 0.00137,
  tokens: {
    prompt_tokens: 5200,
    completion_tokens: 61,
    prompt_tokens_details: { cached_tokens: 4700 },
  },
});
const browser = await open({
  args: [...card, ...fakeMic],
});
async function look(flag) {
  const her = await program({ base: service.base });
  const loaded = [];
  const frames = [];
  const errors = [];
  const page = await visit(browser, her.url + flag, {
    prepare(p) {
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => loaded.push(r.url()));
      p.on("websocket", (ws) => {
        for (const way of ["framesent", "framereceived"])
          ws.on(way, ({ payload }) => {
            if (String(payload).includes('"type":"debug"'))
              frames.push(String(payload));
          });
      });
    },
  });
  await say(page, "你好呀");
  await turned(page, 1);
  await say(page, "今天天气真好，我们聊点什么？");
  await turned(page, 2);
  return { her, page, loaded, frames, errors };
}

const plain = await look("");
ok(
  "without the flag nothing of it is loaded, shown or sent",
  !plain.loaded.some((u) => u.includes("panel")) &&
    !plain.frames.length &&
    !(await plain.page.$(".panel")),
);
await plain.page.close();
await plain.her.stop();

const { her, page, frames, errors } = await look("&debug");
const still = async (name) =>
  out && (await page.screenshot({ path: join(out, `${name}.png`) }));
const text = () => page.textContent(".panel > div");
const show = (n) => page.click(`.panel [data-view="${n}"]`);
// The sums, as they stand there: today by the books, and since the page.
const sums = () =>
  page.$$eval(".panel dl dd", (all) =>
    all.map((e) => Number(e.textContent.replace(/[^\d.]/g, ""))),
  );
const books = () =>
  page.evaluate(() =>
    fetch("/api/settings")
      .then((r) => r.json())
      .then((s) => s.spent.today),
  );
let had;
await until(async () => {
  had = [...(await sums()), await books()];
  return had[2] > 0 && Math.abs(had[2] - had[3]) < 1e-5;
}, 8000).catch(() => {});
ok(
  "what it adds up is what is in the books",
  had[2] > 0 && Math.abs(had[2] - had[3]) < 1e-5 && had[0] === had[2],
  JSON.stringify(had),
);
ok("the cached share is there", /90%/.test(await text()));
await still("1-money");
await show(1);
const talk = page.locator(".panel [data-request]", { hasText: "聊天" }).first();
await talk.click();
ok(
  "a request opens, with why this mind was chosen",
  /为什么是它(?!–)/.test(await text()) &&
    /4700/.test(await text()) &&
    /服务报的/.test(await text()),
);
await still("2-request");
await page.evaluate(() => window.__xiaoke.body().test.pause(false));
await page.waitForTimeout(2500);
await show(2);
ok(
  "the state has the frame's time and what her mind did",
  /算一帧要[\d.]+ 毫秒/.test(await text()) && /答完/.test(await text()),
);
await still("3-state");
// Drawn in software she takes the whole computer: what follows is not of her.
await page.evaluate(() => window.__xiaoke.body().test.pause(true));
await show(3);
await still("4-log");
ok(
  "never a key, nor the player's words",
  !frames.some((f) => f.includes(fakeKey) || f.includes("天气")),
);
// The camera's own button is never under the panel.
await show(0);
await press(page, "camera");
await page.waitForSelector(".me video:visible");
await page.waitForTimeout(500);
for (const width of [1280, 520]) {
  await page.setViewportSize({ width, height: 800 });
  await page.waitForTimeout(200);
  ok(
    `the camera can be seen and turned off, ${width} wide`,
    await page.evaluate(() =>
      [".me video", ".me button"].every((name) => {
        const own = document.querySelector(name);
        const { x, y, width, height } = own.getBoundingClientRect();
        return [
          [0.03, 0.5],
          [0.97, 0.5],
          [0.5, 0.1],
          [0.5, 0.9],
        ].every(
          ([a, b]) =>
            document.elementFromPoint(x + a * width, y + b * height) === own,
        );
      }),
    ),
  );
  await still(`5-camera-${width}`);
}
await page.setViewportSize({ width: 1280, height: 800 });
await page.click(".me button");
await page.waitForSelector(".me", { state: "hidden" });
await page.click(".panel [data-close]");
await page.waitForTimeout(300);
const before = frames.length;
const turns = await page.evaluate(() => window.__xiaoke.seen.turns.length);
await say(page, "再说一句");
await turned(page, turns + 1);
ok(
  "closed, it is gone and nothing more is sent",
  !(await page.$(".panel")) && frames.length === before,
);
ok("no error on the page", !errors.length, errors.join("; "));
await browser.close();
await her.stop();
service.server.closeAllConnections();
service.server.close();
process.exit(code());
