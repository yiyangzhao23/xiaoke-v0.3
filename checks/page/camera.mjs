// The player's camera: when she looks, with which model, and that it goes off. A
// drawn figure takes the place of a person.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fakeOpenRouter } from "../lib/fake-openrouter.mjs";
import { dressed, press, say, shows, turned, view } from "../lib/player.mjs";
import { until, wait } from "../lib/time.mjs";

export default async function camera({ ok, still, begin, out }) {
  const figure = join(
    mkdtempSync(join(tmpdir(), "xiaoke-figure-")),
    "figure.mjpeg",
  );
  execFileSync("convert", [
    ...["-size", "640x360", "xc:#cfe3ea", "-stroke", "#333", "-strokewidth"],
    ...["3", "-fill", "#e8b04a", "-draw", "circle 320,170 320,100"],
    ...["-fill", "#c23b3b", "-draw", "polygon 250,110 390,110 320,30"],
    ...["-fill", "#3b6fc2", "-draw", "rectangle 250,245 390,360"],
    ...["-fill", "#111", "-draw", "circle 295,160 295,154"],
    ...["-draw", "circle 345,160 345,154", "-fill", "none"],
    ...["-draw", "arc 295,175 345,210 10,170", `jpeg:${figure}`],
  ]);
  const asked = [];
  const service = await fakeOpenRouter({
    secondsPerChar: 0.05,
    needs: (words) => /窗口/.test(words),
    looks: (said, round) =>
      /看仔细/.test(said) && !round ? { of: "camera" } : undefined,
    says: (said, all) => void asked.push(all),
  });
  const { go } = await begin({
    service,
    films: [`--use-file-for-fake-video-capture=${figure}`],
  });
  const page = await go();
  await dressed(page);
  const refuse = (name) =>
    page.evaluate((name) => {
      const m = navigator.mediaDevices;
      window.really ??= m.getUserMedia.bind(m);
      m.getUserMedia = name
        ? async () => {
            throw new DOMException("no", name);
          }
        : window.really;
    }, name);
  for (const [name, notice] of [
    ["NotAllowedError", "cameraRefused"],
    ["NotFoundError", "cameraNone"],
    ["NotReadableError", "cameraBusy"],
  ]) {
    await refuse(name);
    await press(page, "camera");
    await shows(page, { notice });
    await still(page, `error-${notice}`);
    await press(page, "dismiss");
  }
  ok("each reason is said by itself");
  await refuse();
  const before = service.shown.length;
  await press(page, "camera");
  await turned(page, 1);
  ok(
    "she looks once by herself",
    service.shown.length === before + 1 && service.shown.at(-1).length === 1,
  );
  await still(page, "camera-on");
  const { jpeg, detail } = service.shown.at(-1)[0];
  writeFileSync(join(out, "camera-seen.jpg"), jpeg);
  ok("a small one", detail === "low", `${jpeg.length} bytes`);
  await wait(3000);
  ok("and not again", service.shown.length === before + 1);
  await say(page, "我戴着什么");
  await turned(page, 2);
  ok(
    "the quick mind that can see has it with every word",
    service.models.at(-1).includes("flash-lite") &&
      service.shown.at(-1).length === 1,
    service.models.at(-1),
  );
  await say(page, "看仔细一点，帽子上有什么");
  await turned(page, 3);
  ok(
    "for details she looks again, finely",
    service.models.at(-1).includes("3.8") &&
      service.shown.at(-1).at(-1).detail === "original",
    service.shown
      .at(-1)
      .map((p) => `${p.detail} ${p.jpeg.length}`)
      .join(),
  );
  await press(page, "play");
  if ((await view(page)).ask) await press(page, "play-hold");
  await shows(page, { playing: "watching" });
  await until(async () => (await view(page)).doing === "rest");
  await wait(1500);
  await say(page, "窗口里是什么");
  await turned(page, 5);
  ok(
    "both at once, each by its name",
    service.shown.at(-1).length === 2 &&
      /摄像头/.test(asked.at(-1)) &&
      /对方给你看的窗口/.test(asked.at(-1)),
  );
  await still(page, "camera-and-game");
  await press(page, "play-stop");
  await press(page, "camera");
  ok(
    "one click turns it off",
    await page.evaluate(
      () =>
        !window.__xiaoke.view().camera &&
        !document.querySelector(".me video").srcObject,
    ),
  );
  await say(page, "现在呢");
  await turned(page, 6);
  ok("and she has no picture then", service.shown.at(-1).length === 0);
  await press(page, "settings");
  await wait(500); // it is drawn again once the settings have come
  await page.getByText("摄像头只有你点了才开").scrollIntoViewIfNeeded();
  await still(page, "camera-settings");
}
