// A drawing goes to her body stroke by stroke while it is being written, and
// begins without waiting for the words after it. Also when she is stopped.
import { fakeOpenRouter } from "../lib/fake-openrouter.mjs";
import { dressed, say, turned } from "../lib/player.mjs";
import { until } from "../lib/time.mjs";

export default async function draws({ ok, begin }) {
  const strokes = Array.from(
    { length: 6 },
    (_, i) => `<path d='M10 ${10 * i + 10}L90 ${10 * i + 10}'/>`,
  ).join("");
  const service = await fakeOpenRouter({
    secondsPerChar: 0.05,
    says: () => `{"draw":"${strokes}"}\n画好了，给你看。\n`,
  });
  const { go } = await begin({ service, mic: false });
  const page = await go();
  await dressed(page);
  const got = () => page.evaluate(() => window.grown);
  await page.evaluate(() => {
    window.grown = [];
    window.__xiaoke.body().grows = () => (line, more) =>
      window.grown.push({
        strokes: line.split("<path").length - 1,
        more,
      });
  });
  await say(page, "画六条线");
  await turned(page, 1);
  const all = await got();
  ok(
    "each stroke comes as it is closed, then the whole",
    all.map((g) => g.strokes).join() === "1,2,3,4,5,6,6" &&
      all.map((g) => g.more).join() === "true,true,true,true,true,true,false",
    all,
  );
  await page.evaluate(() => (window.grown = []));
  await say(page, "再画六条");
  await until(async () => (await got()).length > 1);
  await page.keyboard.press("Escape");
  await until(async () => (await got()).at(-1).more === false);
  const cut = await got();
  ok("stopped, it is through", cut.at(-1).strokes < 6, cut);
  await page.evaluate(() => (window.__xiaoke.body().grows = () => undefined));
  const given = () => page.evaluate(() => window.__xiaoke.seen.lines);
  const before = (await given()).length;
  await say(page, "画六条线");
  await turned(page, 3);
  const lines = (await given()).slice(before);
  ok(
    "a body without it gets the whole once",
    lines.length === 1 && lines[0].split("<path").length === 7,
    lines,
  );
}
