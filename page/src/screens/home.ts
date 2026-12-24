// The first screen while she is there: what stands around her picture. Each
// function gives the HTML of one part, or "" when it is not to be seen. The
// dialogs over it are in sheets.
import {
  earlier,
  frame,
  game,
  hands,
  notices,
  records,
  talk,
  waits,
} from "../texts/index.ts";
import { button, esc, presses } from "./html.ts";
import { hears, talking } from "./status.ts";
import type { View } from "./view.ts";

/** What is always there; the empty parts are filled by the functions below. */
export const frameHtml = `
<canvas class="scene" aria-hidden="true"></canvas>
<div class="stage" role="img" aria-label="${frame.her}"></div>
<p class="record" hidden></p>
<header class="top">
  <div class="line1"><p class="status" role="status" aria-live="polite"></p><span class="mode" hidden></span></div>
  <div class="now"></div>
  <div class="tools"><button type="button" class="quiet mark" ${presses("mark")} title="${frame.markTitle}" hidden>${frame.mark}</button><button type="button" class="quiet" ${presses("settings")}>${frame.settings}</button><button type="button" class="quiet" ${presses("quit-ask")} aria-label="${frame.quitLabel}">${frame.quit}</button></div>
</header>
<section class="words" aria-live="polite" aria-label="${frame.words}"></section>
<div class="notice" role="alert"></div>
<div class="hands"></div>
<div class="me" hidden><video muted playsinline aria-label="${frame.you}"></video><button type="button" class="quiet" ${presses("camera")}>${frame.cameraOff}</button></div>
<div class="bar">
  <button type="button" class="talk" data-hold></button>
  <form class="type"><input name="text" maxlength="500" autocomplete="off" aria-label="${frame.typeLabel}" placeholder="${frame.typeHint}"><button class="send">${frame.send}</button></form>
  <button type="button" class="camera" ${presses("camera")}>${frame.cameraOn}</button>
  <button type="button" class="main play" ${presses("play")}>${frame.play}</button>
</div>
<main class="sheet"></main>`;

/** The line that says that this talk is being written down, and where. */
export function recordHtml(v: View): string {
  if (!v.recording || v.screen !== "home") return "";
  const where = v.recording.split(/[\\/]/).slice(-3, -1).join("/");
  return `<span title="${esc(v.recording)}">${records(esc(where))}</span>`;
}

/** What she waits for, and the buttons of a game. */
export function nowHtml(v: View): string {
  // While she waits for something, pictures go out: it is always to be seen.
  const all = (v.waits ?? [])
    .map((w) => {
      const what = w.for
        ? waits.for(esc(w.for))
        : waits.until(new Date(w.until).toTimeString().slice(0, 5));
      return `<button type="button" class="quiet waits" ${presses("wait-off")} data-value="${w.id}" title="${waits.title}">${what} ✕</button>`;
    })
    .join("");
  if (v.screen !== "home" || !v.playing || v.acting) return all;
  const pause =
    v.playing === "watching"
      ? button("pause", game.pause, "quiet")
      : v.playing === "paused"
        ? button("resume", game.resume, "quiet")
        : "";
  return all + pause + button("play-stop", game.stop, "quiet");
}

/** What was said last, and what she offers to do next. */
export function wordsHtml(v: View): string {
  // A notice stands in their place, unless they are to be read all the same.
  if (v.screen !== "home" || (v.notice && !notices[v.notice].reads)) return "";
  const heard = v.heard ? `<p class="heard">${esc(v.heard)}</p>` : "";
  const said = v.said ? `<p class="said">${esc(v.said)}</p>` : "";
  const more = v.lines.length > 1;
  if (v.acting || !(v.offer || more)) return heard + said;
  const offer = v.offer ? button("offer", esc(v.offer), "soft") : "";
  const past = more ? button("lines", earlier, "past") : "";
  return `${heard}${said}<div class="after">${offer}${past}</div>`;
}

/** While she uses the mouse: how to stop her. */
export function handsHtml(v: View): string {
  if (v.screen !== "home" || !v.acting) return "";
  if (v.acting === "wait")
    return `<p>${hands.wait}</p>${button("act-stop", hands.never, "stop")}`;
  return `<p>${hears(v) ? hands.stopByWord : hands.stopByHand}</p>${button("act-stop", hands.stop, "stop")}`;
}

/** What the button says that is held to talk. */
export const holdLabel = (v: View): string =>
  v.readies ? talk.readies : v.doing === "listen" ? talk.release : talk.hold;

/** What the button at the foot says, and the hint for it. */
export function talkButton(v: View): { label: string; title: string } {
  const way = talking(v);
  if (way === "hold") return { label: holdLabel(v), title: talk.holdTitle };
  if (way === "none") return { label: talk.none, title: "" };
  return { label: v.deaf ? talk.listen : talk.deaf, title: "" };
}
