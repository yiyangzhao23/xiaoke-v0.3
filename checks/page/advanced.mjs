// Services of the player's own: here the stand-in under another address.
import { fakeKey } from "../lib/fake-openrouter.mjs";
import { press, say, shows, turned, view } from "../lib/player.mjs";

export default async function advanced({ ok, still, begin }) {
  const { go, service } = await begin();
  const page = await go();
  await press(page, "settings");
  await page.click("summary");
  await still(page, "settings-advanced");
  const own = async (id) => page.selectOption(`[data-set="slot-${id}"]`, "own");
  await own("chat");
  await page.fill('[name="chat-address"]', "http://example.com/v1");
  await page.fill('[name="chat-model"]', "some-model");
  await page.fill('[name="chat-key"]', fakeKey);
  await own("voice");
  ok(
    "what was typed stays when another one is opened",
    (await page.inputValue('[name="chat-key"]')) === fakeKey,
  );
  const said = (text) =>
    page.waitForFunction(
      (t) => window.__xiaoke.view().advanced?.includes(t),
      text,
      { timeout: 9000 },
    );
  const save = () => page.click("form[data-submit=advanced] button");
  await save();
  await said("https://");
  await page.fill('[name="chat-address"]', service.base);
  await page.fill('[name="voice-address"]', service.base);
  await page.fill('[name="voice-model"]', "some-voice");
  await page.fill('[name="voice-speaker"]', "somebody");
  await page.fill('[name="voice-key"]', "sk-this-one-is-wrong");
  await save();
  await said("Key");
  ok("she says which service did not work, and why");
  await still(page, "settings-advanced-own");
  await page.fill('[name="voice-key"]', fakeKey);
  await save();
  await said("存好");
  await press(page, "settings-done");
  await say(page, "你好");
  await turned(page, 1);
  ok("she answers with the new ones", service.models.at(-1) === "some-model");
  await page.reload();
  await shows(page, { screen: "home" });
  ok(
    "and they are still there",
    (await view(page)).settings.slots.chat.model === "some-model",
  );

  await press(page, "settings");
  await page.click("summary");
  for (const id of ["chat", "voice"])
    await page.selectOption(`[data-set="slot-${id}"]`, "auto");
  await save();
  await said("存好");
  await page.reload();
  await shows(page, { screen: "home" });
  const { slots } = (await view(page)).settings;
  ok(
    "and gone when she goes back to ours",
    !slots.chat.own && !slots.voice.own,
  );
}
