// A talk at home: typed and with the button held, breaking off with Escape,
// the settings and that they stay, and leaving.
import { dressed, press, say, shows, turned, view } from "../lib/player.mjs";
import { wait } from "../lib/time.mjs";

export default async function talk({ ok, still, begin }) {
  const { go, service, her } = await begin();
  const page = await go();
  await dressed(page);
  await shows(page, { screen: "home" });
  service.fail["/chat/completions"] = "wait";
  await say(page, "你喜欢什么样的游戏？");
  await shows(page, { doing: "think" });
  await still(page, "think");
  await page.keyboard.press("Escape");
  delete service.fail["/chat/completions"];
  await shows(page, { doing: "rest" });
  ok("Escape ends the waiting");
  await say(page, "你喜欢什么样的游戏？");
  await shows(page, { doing: "speak", said: true });
  await still(page, "speak");
  await turned(page, 1);
  await shows(page, { doing: "rest" });
  await press(page, "lines");
  ok(
    "both sides are in the list",
    (await page.locator(".lines li").count()) >= 2,
  );
  await press(page, "stay");
  // The button, held.
  const b = await page.locator(".talk").boundingBox();
  await page.mouse.move(b.x + 10, b.y + 10);
  await page.mouse.down();
  await page.waitForFunction(() => window.__xiaoke.seen.micAt);
  await page.mouse.up();
  await page.mouse.down();
  await shows(page, { doing: "listen" });
  await still(page, "listen");
  await page.mouse.up();
  await shows(page, { doing: "rest" });
  // Settings, and that they outlive the page.
  await press(page, "settings");
  await still(page, "settings");
  const pick = (name, value) =>
    page
      .locator(`[data-set="${name}"][value="${value}"]`)
      .check({ force: true });
  await pick("chatty", "quiet");
  await pick("talk", "auto");
  await pick("voice", "lively");
  await page.selectOption('[data-set="hourCap"]', "0.5");
  await press(page, "settings-done");
  await wait(300);
  await still(page, "auto");
  await press(page, "settings");
  await page.reload();
  await shows(page, { screen: "home" });
  const s = (await view(page)).settings;
  ok(
    "the settings are still there after a reload",
    s.chatty === "quiet" &&
      s.talk === "auto" &&
      s.voice === "lively" &&
      s.hourCap === 0.5,
  );
  await page.evaluate(() => window.__xiaoke.body().test.pause(true));
  await dressed(page);
  await page.click(".talk");
  await shows(page, { deaf: true });
  await still(page, "auto-off");
  await page.click(".talk");
  // Leaving.
  await press(page, "quit-ask");
  await still(page, "quit-ask");
  await press(page, "quit");
  await shows(page, { block: "bye" });
  await still(page, "stop-bye");
  ok(
    "the program is gone after 退出",
    await Promise.race([her.gone.then(() => true), wait(4000)]),
  );
}
