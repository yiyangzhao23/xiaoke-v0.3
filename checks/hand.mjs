// The mouse in her room, through the built page: taking the ball and letting it fly;
// and that the mouse never reaches her: a press, a drag and a double click where she
// is do what they do on the empty room, and things keep their distance from her. The paid service is a stand-in.
//
//   node checks/hand.mjs [OUT]
//
// What has to be set in the environment stands in lib/program.mjs. With OUT it
// keeps pictures there; they show the figure and are never for git.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { roomOf } from "./hand/room.mjs";
import { card, open, visit } from "./lib/browser.mjs";
import { fakeOpenRouter } from "./lib/fake-openrouter.mjs";
import { program } from "./lib/program.mjs";
import { tally } from "./lib/tally.mjs";
import { wait } from "./lib/time.mjs";

const [out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true, mode: 0o700 });
const { ok, code } = tally();
const service = await fakeOpenRouter({});
const her = await program({
  base: service.base,
  prefs: { place: "room" }, // where the ball is
});
const browser = await open({ args: card });
const page = await visit(browser, her.url);
const { go, seen, whole, stirs, thing, hand, side, drag } = await roomOf(page);
let shots = 0;
const still = async (name) => {
  if (!out) return;
  await page.evaluate(() =>
    window.__xiaoke.body().test.frame(false, (window.clock += 16)),
  );
  await page.screenshot({ path: join(out, `${++shots}-${name}.png`) });
};

// ---- the ball
const lies = await thing("ball");
const at = await seen("ball");
await page.mouse.move(...at);
ok("over the ball the hand says so", (await hand()) === "thing");
await drag(at, [at[0] - 40, at[1] - 260], { steps: 10 });
await go(0.5);
const up = await thing("ball");
ok("it is held and follows", up.held && up.at[1] > lies.at[1] + 0.5);
await still("held");
await wait(200);
await page.mouse.up();
await go(6);
const down = await thing("ball");
ok("let go, it falls and lies still", down.rests && down.at[1] < 0.075);
ok("nothing of that turned the view", Math.abs(await side()) < 1);

const from = await seen("ball");
await drag(from, [from[0] + 160, from[1] - 60], { steps: 4 });
await page.mouse.up();
await go(0.3);
const flies = await thing("ball");
await still("flies");
await go(8);
const end = await thing("ball");
ok(
  "let go on the way, it flies on and stays in the room",
  flies.at[0] > down.at[0] + 0.15 &&
    end.rests &&
    Math.abs(end.at[0]) < 2.5 &&
    Math.abs(end.at[2]) < 2,
  end.at.map((v) => v.toFixed(2)).join(" "),
);

// ---- the mouse never reaches her
const own = await page.evaluate(() =>
  Math.max(...Array.from({ length: 25 }, () => window.stirs())),
);
const calm = (name, good, moved, more = "") =>
  ok(
    `${name}, and nothing of her moves`,
    good && moved < own + 0.5,
    `${more} ${moved.toFixed(2)} cm, by herself ${own.toFixed(2)}`,
  );
for (const part of ["head", "upperChest", "hips", "leftHand"]) {
  const at = await seen(part);
  await page.mouse.move(...at);
  const says = await hand();
  const was = await side();
  await page.mouse.click(...at);
  const moved = await stirs();
  calm(
    `a press where her ${part} is does nothing`,
    says === "" && Math.abs((await side()) - was) < 1,
    moved,
  );
}
const chest = await seen("upperChest");
const was = await side();
await page.mouse.move(...chest);
await page.mouse.down();
await wait(400); // a long press
await page.mouse.move(chest[0] + 100, chest[1], { steps: 6 });
const dragged = await stirs();
await page.mouse.up();
calm(
  "a drag that begins where she is turns the view",
  Math.abs((await side()) - was) > 20,
  dragged,
);
await still("turned");
await page.mouse.dblclick(...(await seen("upperChest")));
const twice = await stirs();
await go(3);
calm(
  "a double click there brings the view back",
  Math.abs((await side()) - was) < 1,
  twice,
);
const ball = await seen("ball");
await drag(ball, [ball[0] + 100, ball[1]], { button: "right" });
await page.mouse.up({ button: "right" });
ok(
  "the right button turns the view from anywhere",
  Math.abs((await side()) - was) > 20,
);
await page.mouse.dblclick(200, 200);
await go(3);

// ---- things keep their distance from her
const apart = async () => {
  const { at } = await thing("ball");
  return Math.min(
    ...(await whole()).map(([x, , z]) => Math.hypot(at[0] - x, at[2] - z)),
  );
};
await page.evaluate(() =>
  window.__xiaoke.body().test.flies("ball", [0, 1.1, 1.8], [0, 1.2, -4.5]),
);
let [nearest, moved] = [9, 0];
for (let i = 0; i < 3; i++) {
  moved = Math.max(moved, await stirs());
  nearest = Math.min(nearest, await apart());
}
await still("flies-near");
calm(
  "a thing that flies keeps its distance from her",
  nearest > 0.25,
  moved,
  `${(nearest * 100).toFixed(0)} cm from her,`,
);
// From beside her on the floor, a little nearer to the player.
await page.evaluate(() =>
  window.__xiaoke.body().test.flies("ball", [-1, 0.1, 0.3], [0, 0, 0]),
);
await go(2);
const lying = await seen("ball");
const middle = await seen("hips");
await drag(lying, middle, { steps: 12 });
const meanwhile = await stirs();
await go(1);
const far = await apart();
const { held, at: there } = await thing("ball");
await still("held-near");
await page.mouse.up();
calm(
  "a thing that is held keeps its distance too",
  held && far > 0.25 && far < 0.8,
  meanwhile,
  `at ${there.map((v) => v.toFixed(2))}, ${(far * 100).toFixed(0)} cm from her,`,
);

await browser.close();
await her.stop();
service.server.closeAllConnections();
service.server.close();
process.exit(code());
