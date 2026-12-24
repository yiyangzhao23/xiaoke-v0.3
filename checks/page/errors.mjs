// What the service, the system or the game can do to her, and the way back from
// each.
import { fakeOpenRouter } from "../lib/fake-openrouter.mjs";
import { answered, dressed, press, say, shows, view } from "../lib/player.mjs";

export default async function errors({ ok, still, begin }) {
  const service = await fakeOpenRouter({ secondsPerChar: 0.05 });
  const { go } = await begin({
    service,
    prefs: { playTalk: "hold" },
  });
  const page = await go();
  await dressed(page);
  const chat = "/chat/completions";
  const broken = async (how, id, name = "error-" + id) => {
    service.fail[chat] = how;
    await say(page, "你好");
    await shows(page, { notice: id }, 30000);
    await still(page, name);
    delete service.fail[chat];
  };
  await broken(500, "busy");
  await press(page, "fix");
  await answered(page);
  ok("asked again, she answers");
  await page.keyboard.press("Escape");
  await shows(page, { doing: "rest" });
  service.fail["/audio/speech"] = 500;
  await say(page, "你好");
  await shows(page, { notice: "noVoice" });
  await still(page, "error-noVoice");
  delete service.fail["/audio/speech"];
  await press(page, "dismiss");
  await broken(0, "offline");
  await press(page, "fix");
  await shows(page, { notice: null });
  await broken(402, "noMoney");
  await press(page, "dismiss");
  await broken(401, "signedOut");
  await press(page, "dismiss");
  await broken(403, "allRefused");
  const refused = await page.locator(".notice").innerText();
  ok(
    "a model the account may not use is named",
    /\/.*。/.test(refused),
    refused,
  );
  await press(page, "dismiss");
  // The window picker, cancelled and refused by the system.
  const share = (v) => page.evaluate((v) => (window.share = v), v);
  await share("cancel");
  await press(page, "play");
  await shows(page, { notice: "shareRefused" });
  await still(page, "error-shareRefused");
  await share("system");
  await press(page, "fix");
  await shows(page, { notice: "shareBlocked" });
  await still(page, "error-shareBlocked");
  await press(page, "fix");
  await shows(page, { guide: "shareBlocked" });
  await still(page, "guide-shareBlocked");
  await share({ color: "#26324a" });
  await press(page, "guide-done");
  await shows(page, { playing: "watching", guide: null });
  ok("the guide leads back to the game");
  await share({ color: "#000" });
  await shows(page, { notice: "black", playing: "held" }, 30000);
  await still(page, "error-black");
  await share({ color: "#26324a" });
  await press(page, "fix");
  await shows(page, { playing: "watching", notice: null });
  ok("a window chosen again after a black one");
  await broken(0, "offline", "error-offline-playing");
  ok(
    "without the network she is not looking",
    (await view(page)).playing === "held",
  );
  await press(page, "fix");
  await shows(page, { playing: "watching" });
  await page.evaluate(() => window.closeGame());
  await shows(page, { notice: "gameClosed", playing: null });
  await still(page, "error-gameClosed");
}
