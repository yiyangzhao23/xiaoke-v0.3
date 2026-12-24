// Beside a game: she sees the shared window, answers about it, offers more than
// a hint, and sees nothing while it is paused.
import { fakeOpenRouter } from "../lib/fake-openrouter.mjs";
import { dressed, press, say, shows, turned } from "../lib/player.mjs";
import { wait } from "../lib/time.mjs";

export default async function play({ ok, still, begin }) {
  // Her first answer about the game takes a while, as a real one does.
  const { go, service } = await begin({
    service: await fakeOpenRouter({
      secondsPerChar: 0.1,
      seeMs: [4500],
      hinted: (t) => t.includes("answers"),
    }),
  });
  const page = await go();
  await dressed(page);
  await press(page, "play");
  await shows(page, { ask: "talk" });
  await still(page, "play-ask");
  await press(page, "play-auto");
  await shows(page, { playing: "watching" });
  await wait(2300);
  await still(page, "watching");
  ok("her first picture is there", service.calls.length > 0);
  const before = await page.evaluate(() => window.__xiaoke.seen.turns.length);
  await say(page, "我卡住了，这扇门怎么开？");
  await wait(2500); // after she has said that she is looking
  await still(page, "watching-think");
  ok(
    "she says that she is thinking",
    (await page.textContent(".status")).includes("让我想想"),
    await page.textContent(".status"),
  );
  await shows(page, { doing: "speak", said: true });
  await still(page, "watching-speak");
  await turned(page, before + 1);
  ok("the question took the picture along", service.pictures.at(-1));
  await shows(page, { offer: "直接告诉我" });
  await press(page, "offer");
  await turned(page, before + 2);
  await press(page, "lines");
  await still(page, "lines");
  await press(page, "stay");
  await press(page, "pause");
  await shows(page, { playing: "paused" });
  await still(page, "paused");
  await say(page, "还看得见吗");
  await turned(page, before + 3);
  ok("paused, no picture goes along", !service.pictures.at(-1));
  await press(page, "resume");
  await shows(page, { playing: "watching" });
  await press(page, "play-stop");
  await shows(page, { playing: null });
  // The second time she does not ask again.
  await press(page, "play");
  await shows(page, { playing: "watching", ask: null });
  ok("the second time she goes straight to the window");
}
