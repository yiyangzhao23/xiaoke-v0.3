// The browser of a check: how Chromium is started and her page is opened, and
// what stands in for its microphone and its window picker.
import { chromium } from "playwright";
import { shows } from "./player.mjs";

// What a browser needs to draw her with the graphics card; with SOFTWARE set it
// goes without: right, but about a second for each picture.
export const card = process.env.SOFTWARE
  ? []
  : ["--use-gl=angle", "--use-angle=gl-egl", "--enable-gpu"];

// A silent microphone, allowed without a question.
export const fakeMic = [
  "--use-fake-ui-for-media-stream",
  "--use-fake-device-for-media-stream",
];

export const open = (options = {}) =>
  chromium.launch({
    executablePath: process.env.PW_EXECUTABLE,
    ...options,
    args: [
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--autoplay-policy=no-user-gesture-required",
      ...(options.args ?? []),
    ],
  });

// Opens her page. Drawn in software, a frame of her takes about a second, so
// the drawing stops unless draw is set.
export async function visit(browser, url, { prepare, ...options } = {}) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    ...options,
  });
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await prepare?.(page);
  await page.goto(url.trim());
  await ready(page);
  return page;
}
export async function ready(page, { draw = false } = {}) {
  await page.waitForFunction(() => window.__xiaoke?.body());
  if (!draw) await page.evaluate(() => window.__xiaoke.body().test.pause(true));
  await page.waitForFunction(() => window.__xiaoke.connected);
  if (process.env.DATA) await shows(page, { body: true }, 40000);
}

// A painted canvas in place of the browser's own window picker, which no
// script can press. window.share says what the next choice brings: a scene
// from paint, "cancel" or "system".
export const pretendWindow = (page) =>
  page.addInitScript(() => {
    window.share = { color: "#26324a" };
    navigator.mediaDevices.getDisplayMedia = async () => {
      if (window.share === "cancel")
        throw new DOMException("Permission denied", "NotAllowedError");
      if (window.share === "system")
        throw new DOMException(
          "Permission denied by system",
          "NotAllowedError",
        );
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 360;
      const g = canvas.getContext("2d");
      const paint = () => {
        g.fillStyle = window.share.color;
        g.fillRect(0, 0, 640, 360);
        if (window.share.color === "#000") return;
        g.fillStyle = "#6b4c3a";
        g.fillRect(0, 270, 640, 90);
        g.fillStyle = "#f6d36b";
        g.fillRect(240, 150, 40, 40);
      };
      paint();
      const timer = setInterval(paint, 200);
      const stream = canvas.captureStream(5);
      window.closeGame = () => {
        clearInterval(timer);
        const track = stream.getVideoTracks()[0];
        track.stop();
        track.onended?.();
      };
      return stream;
    };
  });
