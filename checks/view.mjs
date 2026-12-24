// The player's hand on the view, through the built page: dragging, the wheel
// and a double click (hand); and that buttons, the text field and holding to
// speak are not disturbed, and she is in sight from every side of her room
// (page). The paid service is a stand-in.
//
//   node checks/view.mjs hand|page [OUT]
//
// What has to be set in the environment stands in lib/program.mjs. With OUT it
// keeps pictures there; they show the figure and are never for git.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { card, fakeMic, open, visit } from "./lib/browser.mjs";
import { fakeOpenRouter } from "./lib/fake-openrouter.mjs";
import { press, shows, view } from "./lib/player.mjs";
import { program } from "./lib/program.mjs";
import { tally } from "./lib/tally.mjs";

const [part, out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true, mode: 0o700 });
const { ok, code } = tally();
const service = await fakeOpenRouter({ secondsPerChar: 0.05 });
const her = await program({ base: service.base, prefs: { talk: "hold" } });
const browser = await open({
  args: [...card, ...fakeMic],
});
const page = await visit(browser, her.url);
await page.evaluate(() => {
  window.clock = performance.now();
  window.go = (seconds) => {
    const { stage } = window.__xiaoke.body();
    for (let i = 0; i < seconds * 20; i++)
      stage.update((window.clock += 1000 / 20));
  };
  window.go(2);
});
// From which side, how high and how far away the view is, and where she is
// in the picture.
const eye = (seconds = 1.5) =>
  page.evaluate((seconds) => {
    window.go(seconds);
    const { stage } = window.__xiaoke.body();
    const { camera } = stage;
    const head = stage.model.humanoid.getRawBoneNode("head");
    const at = head.getWorldPosition(camera.position.clone());
    const { x, y, z } = camera.position;
    const from = [x - at.x, z - at.z];
    camera.updateMatrixWorld();
    const seen = at.clone().project(camera);
    return {
      side: (Math.atan2(...from) * 180) / Math.PI,
      up: y,
      level: -camera.getWorldDirection(at.clone()).y,
      far: Math.hypot(...from, y - at.y),
      seen: [seen.x, seen.y],
    };
  }, seconds);
const drag = async (dx, dy) => {
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(400 + dx / 2, 300 + dy / 2);
  await page.mouse.move(400 + dx, 300 + dy);
  await page.mouse.up();
};
let shots = 0;
const still = async (name) => {
  if (!out) return;
  await page.evaluate(() => {
    window.__xiaoke.body().test.frame(false, (window.clock += 16));
  });
  await page.screenshot({ path: join(out, `${part}-${++shots}-${name}.png`) });
};
const near = (a, b, within) => Math.abs(a - b) <= within;
const inside = (e) => Math.abs(e.seen[0]) < 0.9 && Math.abs(e.seen[1]) < 1;
const play = (line, seconds) =>
  page.evaluate(
    ([line, seconds]) => {
      window.__xiaoke.body().play(line);
      window.go(seconds);
    },
    [line, seconds],
  );

if (part === "hand") {
  const first = await eye();
  await still("first");
  ok("at first she is seen from the front", near(first.side, 0, 1));
  await drag(-257, 0);
  const round = await eye();
  ok("a drag goes round her", near(round.side, 90, 3), round.side.toFixed(1));
  ok("and keeps the distance", near(round.far, first.far, 0.12));
  ok("she stays in the picture", inside(round));
  await still("side");
  await drag(0, 120);
  const above = await eye();
  ok("down is from above", above.up > round.up + 1, above.up.toFixed(2));
  await still("above");
  await drag(0, -400);
  const below = await eye();
  ok("never from below", below.level > -0.01, below.level.toFixed(2));

  await page.mouse.move(400, 300);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -100);
  const close = await eye();
  ok("the wheel comes nearer", close.far < 0.75 * below.far && close.far > 0.3);
  await still("close");
  await play('{"both":{"at":"up"}}', 2.5);
  const hands = await eye(0);
  ok(
    "her hands do not move the player's view",
    near(hands.far, close.far, 0.1),
  );
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 100);
  const away = await eye();
  ok("it does not go away for ever", away.far < 7, away.far.toFixed(2));

  await play('{"body":"step left x3"}', 4);
  const along = await eye(3);
  ok(
    "it goes along with her",
    inside(along) && near(along.side, away.side, 8),
    along.seen.map((v) => v.toFixed(2)),
  );
  await page.mouse.dblclick(400, 300);
  const again = await eye(4);
  ok("a double click is as it was", near(again.side, 0, 8) && inside(again));
  ok("and as near", near(again.far, first.far, 0.5), again.far.toFixed(2));
  await still("again");
}

if (part === "page") {
  // What is not hers to be caught.
  await page.click(".type input");
  await page.keyboard.type("你好");
  await drag(60, 0);
  ok(
    "after a drag the player goes on writing",
    await page.evaluate(() => document.activeElement.name === "text"),
  );
  await page.keyboard.type("呀");
  ok("in the same words", (await page.inputValue(".type input")) === "你好呀");
  await page.fill(".type input", "");
  await eye(1);
  const talk = await page.locator("[data-hold]:visible").first().boundingBox();
  const at = await eye(0);
  await page.mouse.move(talk.x + 20, talk.y + 10);
  await page.mouse.down();
  await shows(page, { doing: "listen" });
  await page.mouse.move(talk.x + 200, talk.y - 200);
  const held = await eye(1);
  ok("holding to speak turns nothing", near(held.side, at.side, 1));
  ok("and is held", (await view(page)).doing === "listen");
  const lamp = () => page.evaluate(() => window.__xiaoke.body().test.light());
  ok("her lamp shows that she listens", (await lamp()) === "listen");
  await page.mouse.up();
  await press(page, "settings");
  await shows(page, { screen: "settings" });
  ok("a button is a button", true);
  await press(page, "settings-done");

  // Round her in the room.
  await page.mouse.dblclick(400, 300);
  await eye(3);
  for (const [name, dx, dy] of [
    ["room", 0, 0],
    ["room-left", -200, 40],
    ["room-back", -314, 30],
    ["room-right", -260, 0],
  ]) {
    await drag(dx, dy);
    ok(`she is in sight, ${name}`, inside(await eye()));
    await still(name);
  }
}

await browser.close();
await her.stop();
service.server.closeAllConnections();
service.server.close();
process.exit(code());
