// A dance she does not know: she answers at once, works it out in the background
// with a writer from a folder, and then has it in her book. A wish about it
// changes it, and the settings can forget it.
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fakeOpenRouter } from "../lib/fake-openrouter.mjs";
import { dressed, press, say, shows, turned } from "../lib/player.mjs";
import { until, wait } from "../lib/time.mjs";

export default async function learn({ ok, begin, out }) {
  const folder = mkdtempSync(join(tmpdir(), "xiaoke-pieces-"));
  const put = (name, piece) =>
    writeFileSync(join(folder, name), JSON.stringify(piece));
  const then = [{ both: "up" }, { both: { at: "hips" } }];
  put("海草舞.json", {
    ...{ name: "海草舞", also: ["海草"], about: "双手交叉，像海草那样摇" },
    line: { bpm: 132, then },
  });
  put("海草舞.2.json", {
    name: "海草舞",
    line: { bpm: 132, repeat: 2, then },
  });
  const heard = [];
  const service = await fakeOpenRouter({
    secondsPerChar: 0.05,
    learns: (words) => /海草舞|太空步/.test(words),
    better: (words) => /再高/.test(words),
    says: (said, all) => void heard.push(all),
  });
  const { go, her } = await begin({
    service,
    mic: false,
    models: {
      models: [
        { name: "hand", service: "folder", id: folder, can: ["writing"] },
      ],
      offers: { compose: "hand" },
    },
  });
  const page = await go();
  await dressed(page);
  const book = () => {
    const file = join(her.data, "book", "海草舞.json");
    return existsSync(file) && JSON.parse(readFileSync(file, "utf8"));
  };
  // Nobody writes movements for her until the player switches it on. She may
  // mention that once.
  const offers = () => heard.filter((all) => all.includes("学新动作")).length;
  await say(page, "来个太空步");
  await turned(page, 1);
  ok("switched off, she may say where it is", offers() === 1);
  await shows(page, { doing: "rest" });
  await say(page, "再来个太空步");
  await turned(page, 2);
  ok("and that only once", offers() === 1);
  await shows(page, { doing: "rest" });
  await press(page, "settings");
  await page.locator('[data-set="learns"][value="on"]').check();
  await page.waitForFunction(() => window.__xiaoke.view().settings.learns);
  await page.screenshot({ path: join(out, "learns-on.png") });
  await press(page, "settings-done");
  await say(page, "跳个海草舞");
  await turned(page, 3);
  await until(book, 30000);
  const one = book();
  ok("it is in her book", one.by === "by hand" && one.line.repeat === 2, one);
  await turned(page, 4);
  ok("she is told, and calls it", heard.at(-1).includes("你私下练好了"));
  ok("and knows it by name", heard.at(-1).includes("你学会的动作"));
  await shows(page, { doing: "rest" });
  await say(page, "手再高一点");
  await until(() => book().said, 30000);
  ok("what the player says about it is kept", true, book().said[0].text);
  // The page is loaded anew while she works something out.
  const draft = join(her.data, "book", "draft");
  await until(() => !existsSync(draft), 30000);
  put("太空步.json", {
    name: "太空步",
    line: { bpm: 100, lasts: 6, then },
  });
  const learnt = join(her.data, "book", "太空步.json");
  await say(page, "来个太空步");
  await until(() => existsSync(draft));
  await page.reload();
  ok("not through when the page went", !existsSync(learnt));
  await until(() => existsSync(learnt), 60000);
  ok("and the next page goes on with it", !existsSync(draft));
  // What is in her book stands in the settings, and can be forgotten there.
  await dressed(page);
  await shows(page, { doing: "rest" });
  await press(page, "settings");
  await wait(500); // it is drawn again once the settings have come
  await page.locator(".learnt").scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(out, "learnt.png") });
  const theDance = page.locator(".learnt li", { hasText: "海草舞" });
  await theDance.locator("button").click();
  await page.screenshot({ path: join(out, "forget.png") });
  await page.locator('.learnt [data-press="forget"]').click();
  await until(() => !existsSync(join(her.data, "book", "海草舞.json")));
  await until(async () => !(await theDance.count())); // the others stay
  ok("forgotten in the settings", existsSync(learnt));
  rmSync(folder, { recursive: true });
}
