// A key with a limit: what is left on it, and what follows when it is gone.
import { fakeKey } from "../lib/fake-openrouter.mjs";
import { answered, dressed, paste, press, say, shows } from "../lib/player.mjs";

export default async function limit({ ok, still, begin }) {
  const { service, go } = await begin({ mic: false });
  const page = await go();
  await dressed(page);
  service.key.left = 4.87;
  await press(page, "settings");
  await page.waitForFunction(() =>
    document.querySelector(".money")?.textContent.includes("$4.87"),
  );
  await still(page, "settings-left");
  ok("the settings say what the key may still spend");
  await press(page, "settings-done");
  service.fail["/chat/completions"] = 402;
  await say(page, "你好");
  await shows(page, { notice: "noMoney" });
  await still(page, "error-noMoney");
  await press(page, "fix");
  await shows(page, { ask: "money" });
  await still(page, "money");
  await press(page, "other-key");
  await shows(page, { screen: "login", ask: null });
  await still(page, "other-key");
  await press(page, "key-cancel");
  await shows(page, { screen: "home" });
  ok("and there is a way back to the key she has");
  await say(page, "你好");
  await shows(page, { notice: "noMoney" });
  await press(page, "fix");
  await press(page, "other-key");
  service.key.left = 0;
  await paste(page, fakeKey);
  await shows(page, { screen: "login", notice: "noMoney" });
  ok("a key with nothing left is not taken");
  service.key.left = 5;
  delete service.fail["/chat/completions"];
  await paste(page, fakeKey);
  await shows(page, { screen: "home", notice: null });
  await say(page, "你好");
  await answered(page);
  ok("with another key she goes on");
}
