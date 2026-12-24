// Where the key is kept: a key file that cannot be read, nor deleted, and a
// computer that keeps none.
import { chmodSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fakeKey } from "../lib/fake-openrouter.mjs";
import { press, say, shows, turned } from "../lib/player.mjs";
import { until } from "../lib/time.mjs";

export default async function keys({ ok, still, begin }) {
  const { go, her } = await begin({ key: false, mic: false });
  const dir = join(her.dir, "config", "xiaoke");
  const page = await go();
  await shows(page, { screen: "login" });
  await page.fill(".first input", fakeKey);
  await page.press(".first input", "Enter");
  await shows(page, { screen: "home" });
  const file = readdirSync(dir).map((f) => join(dir, f))[0];
  ok("only the player can read the key", !(statSync(file).mode & 0o77));
  chmodSync(file, 0);
  chmodSync(dir, 0o500);
  try {
    await press(page, "settings");
    await until(
      async () =>
        (
          await page.evaluate(() =>
            fetch("/api/settings").then((r) => r.json()),
          )
        ).state === "unknown",
    );
    await press(page, "logout");
    await shows(page, { notice: "notCleared" });
    ok("she says that the key could not be removed");
    await still(page, "error-notCleared");
  } finally {
    chmodSync(dir, 0o700);
  }
  await press(page, "fix");
  await shows(page, { screen: "login", notice: null });
  ok("and removes it when she can", !readdirSync(dir).length);

  // As on a Mac whose keychain refuses: nothing is written, and she says so.
  const mac = await begin({
    key: false,
    mic: false,
    args: ["-no-key-file"],
  });
  const there = await mac.go();
  await shows(there, { screen: "login" });
  await there.fill(".first input", fakeKey);
  await there.press(".first input", "Enter");
  await shows(there, { screen: "home", notice: "notSaved" });
  ok("without a keychain she says that she cannot remember the key");
  await still(there, "error-notSaved");
  ok(
    "and there is no file with it",
    !readdirSync(mac.her.dir, { recursive: true }).some((f) =>
      /openrouter-key|key-/.test(f),
    ),
    readdirSync(mac.her.dir, { recursive: true }).join(" ").slice(0, 200),
  );
  await say(there, "你好");
  await turned(there, 1);
  ok("the key works until she quits");
}
