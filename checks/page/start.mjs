// First start, from the download to the first word; then signing out and
// typing a key.
import { fakeKey } from "../lib/fake-openrouter.mjs";
import { dressed, paste, press, shows, view } from "../lib/player.mjs";
import { until } from "../lib/time.mjs";

export default async function start({ ok, still, begin }) {
  let files = { state: "working", done: 11e6, total: 212e6 };
  const { go, visitor } = await begin({ prefs: null, key: false });
  const page = await go((page) =>
    page.route("**/api/files*", (r) =>
      files ? r.fulfill({ json: files }) : r.continue(),
    ),
  );
  await shows(page, { screen: "meet" });
  await still(page, "meet-start");
  files = { ...files, done: 147e6 };
  await until(async () => (await view(page)).progress > 0.5);
  await still(page, "meet-half");
  files = { ...files, state: "failed" };
  await shows(page, { notice: "avatarFailed" });
  await still(page, "error-avatarFailed");
  files = undefined; // from here on the real answer: everything is there
  await press(page, "fix");
  await shows(page, { screen: "login", body: true }, 40000);
  ok(
    "the download over, she is there and waits for a pasted key",
    await page.evaluate(() => document.activeElement.id === "key"),
  );
  await still(page, "login");
  // Refused, then the real way round.
  await page.route("**/api/signin", (r) => r.fulfill({ status: 500 }));
  await press(page, "login");
  await shows(page, { notice: "loginRefused" });
  await still(page, "error-loginRefused");
  await page.unroute("**/api/signin");
  const [tab] = await Promise.all([
    visitor.waitForEvent("page"),
    press(page, "fix"),
  ]);
  await shows(page, { waiting: true });
  await still(page, "login-wait");
  await tab.waitForSelector("#yes");
  await tab.click("#yes");
  await shows(page, { screen: "greet" });
  ok("signing in brings her to the first hello");
  await still(page, "greet");
  await press(page, "mic");
  await shows(page, { greeting: "try" });
  await still(page, "greet-try");
  const big = await page.locator(".talk-big").boundingBox();
  await page.mouse.move(big.x + 20, big.y + 20);
  await page.mouse.down();
  await shows(page, { doing: "listen" });
  await still(page, "greet-listen");
  await page.mouse.up();
  await shows(page, { notice: "unheard" });
  ok("silence is not taken for a hello");
  await press(page, "fix");
  await press(page, "skip-voice");
  await shows(page, { screen: "home" });
  await still(page, "home");
  await page.reload();
  await shows(page, { screen: "home" });
  ok("the second start goes straight home");
  // Signing out and typing a key.
  await page.evaluate(() => window.__xiaoke.body().test.pause(true));
  await dressed(page);
  await press(page, "settings");
  await press(page, "logout");
  await shows(page, { screen: "login" });
  await page.fill(".first input", "sk-or-not-a-good-one-0000");
  await page.press(".first input", "Enter");
  await shows(page, { notice: "keyBad" });
  await still(page, "error-keyBad");
  await paste(page, `给你的 Key：${fakeKey}，慢慢用。`);
  await shows(page, { screen: "home", notice: null });
  ok("a bad key is refused; a good one, pasted in its message, kept");
}
