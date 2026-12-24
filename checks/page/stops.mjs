// The hour's limit, and everything that takes the whole window: a second window,
// the program gone, a browser that cannot show her.
import { fakeOpenRouter } from "../lib/fake-openrouter.mjs";
import { pretendWindow } from "../lib/browser.mjs";
import { dressed, press, say, shows, turned, view } from "../lib/player.mjs";
import { program } from "../lib/program.mjs";
import { until, wait } from "../lib/time.mjs";

export default async function stops({ ok, still, begin, atEnd }) {
  // Beside a game two models may answer one question, and both are paid.
  const service = await fakeOpenRouter({ secondsPerChar: 0.05, cost: 0.21 });
  const { go, her, visitor } = await begin({
    service,
    mic: false,
    prefs: { hourCap: 0.5, playTalk: "hold" },
  });
  const page = await go();
  await dressed(page);
  await press(page, "play");
  await shows(page, { playing: "watching" });
  await wait(1500);
  await say(page, "你好");
  await shows(page, { notice: "nearCap" });
  await still(page, "error-nearCap");
  await press(page, "dismiss");
  await say(page, "你好");
  await turned(page, 2);
  await say(page, "你好");
  await shows(page, { notice: "hourCap", playing: "held" });
  ok("over the limit she neither looks nor asks");
  await still(page, "error-hourCap");
  await press(page, "fix");
  await shows(page, { screen: "settings" });
  await page.selectOption('[data-set="hourCap"]', "2");
  await press(page, "settings-done");
  await shows(page, { notice: null, playing: "watching" });
  ok("with a higher limit she goes on");
  await press(page, "play-stop");
  // No microphone was allowed here.
  const b = await page.locator(".talk").boundingBox();
  await page.mouse.move(b.x + 10, b.y + 10);
  await page.mouse.down();
  await until(async () =>
    ["micBlocked", "micGone"].includes((await view(page)).notice),
  );
  await page.mouse.up();
  const mic = (await view(page)).notice;
  await still(page, "error-" + mic);
  ok("without a microphone she says so:", true, mic);
  if (mic === "micBlocked") {
    await press(page, "fix");
    await still(page, "guide-micBlocked");
    await page.keyboard.press("Escape");
  } else await press(page, "dismiss");
  await still(page, "home-nomic");
  // Another window.
  const second = await visitor.newPage();
  await pretendWindow(second);
  await second.goto(her.url);
  await shows(second, { block: "twice" });
  await still(second, "stop-twice", { anew: true });
  await press(second, "unblock");
  await shows(second, { screen: "home" });
  await shows(page, { block: "twice" });
  ok("she moves to the other window, and the first one says so");
  await second.close();
  await press(page, "unblock");
  await shows(page, { screen: "home" });
  ok("and back");
  // The program ends under her.
  her.child.kill("SIGKILL");
  await shows(page, { block: "gone" }, 15000);
  await still(page, "stop-gone", { anew: true });
  ok("the page says when the program is gone");
  // A browser that cannot do it, and one without graphics. Both answers
  // are made up in the page.
  const again = await program({ base: service.base });
  atEnd(() => again.stop());
  for (const [name, prepare] of [
    [
      "browser",
      () =>
        Object.defineProperty(navigator, "userAgent", {
          value: "Version/19.0 Safari/605.1.15",
        }),
    ],
    [
      "graphics",
      () => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
          return /webgl/.test(kind) ? null : get.call(this, kind, ...rest);
        };
      },
    ],
  ]) {
    const p = await visitor.newPage();
    await p.addInitScript(prepare);
    await p.goto(again.url);
    await shows(p, { block: name });
    await still(p, "stop-" + name);
    ok("stops for: " + name);
    await p.close();
  }
}
