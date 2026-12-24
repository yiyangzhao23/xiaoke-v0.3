// Draws a View and reports what was pressed. It knows nothing about the
// program or about her. The HTML of each part is in home.ts, notices.ts and
// sheets; how it is put into the page in redraw.ts.
import { type Light, createScene } from "../place/index.ts";
import { notices } from "../texts/index.ts";
import "../styles/index.css";
import {
  frameHtml,
  handsHtml,
  holdLabel,
  nowHtml,
  recordHtml,
  talkButton,
  wordsHtml,
} from "./home.ts";
import { listen } from "./input.ts";
import { noticeHtml } from "./notices.ts";
import type { Press } from "./presses.ts";
import { createPut } from "./redraw.ts";
import { asks, sheetHtml } from "./sheets/index.ts";
import { lightOf, statusOf, titleOf } from "./status.ts";
import type { View } from "./view.ts";

/** What the screens tell, for the player and for her body. */
export type Reports = Readonly<{
  press: Press;
  frame(near: boolean): void; // she stands beside a game, or alone
  covered(high: number): void; // so much of her picture, from below
  lit(light: Light): void; // how she is, for the light in her room
}>;
/** The screens. */
export type UI = Readonly<{
  show(view: View): void;
  stage: HTMLElement; // where her picture goes
  typing(): boolean; // the player is writing to her
  loud(rms: number): void; // how loud the microphone is
}>;

/** Fills the page with the frame of all screens, ready to show a View. */
export function createUI(root: HTMLElement, first: View, to: Reports): UI {
  root.innerHTML = frameHtml;
  const parts = partsOf(root);
  const { status, record, now, words, notice, hands, sheet, talk } = parts;
  const scene = createScene(parts.scene);
  let view = first;
  let shown = false;
  const put = createPut(
    root,
    [status, record, now, words, notice, hands, sheet, talk, parts.text],
    () => show(view),
  );
  const { typing } = listen(root, parts, to.press, () => view);

  // How high what is said now stands over her. The way back to older lines
  // stands at the side and hides nothing of her.
  new ResizeObserver(() => {
    const box = words
      .querySelector(".heard, .said, .soft")
      ?.getBoundingClientRect();
    to.covered(box?.height ? innerHeight - box.top : 0);
  }).observe(words);

  let near: boolean | undefined;
  // What the styles go by, the light and her place on the page.
  function setStage() {
    const light = lightOf(view);
    const yes = (is: unknown) => (is ? "yes" : "no");
    const beside = !!view.playing;
    Object.assign(root.dataset, {
      screen: view.screen,
      light,
      present: yes(view.body),
      playing: (view.screen === "home" && view.playing) || "no",
      acting: yes(view.acting),
      over: view.confirm ? "tall" : yes(asks(view)),
      notice: yes(view.notice),
      stuck: yes(view.notice && notices[view.notice].stuck),
    });
    if (view.screen === "meet") scene.arriving(view.progress ?? 0);
    else scene.light(light);
    to.lit(light);
    root.dataset.near = yes(beside);
    if (beside !== near) to.frame((near = beside));
  }

  // The picture of the player. It is not redrawn with the rest, or it would
  // start again each time.
  function setCamera() {
    const { me, video, camera } = parts;
    if (video.srcObject !== (view.camera ?? null)) {
      video.srcObject = view.camera ?? null;
      if (view.camera) void video.play().catch(() => undefined);
    }
    me.hidden = view.screen !== "home" || !view.camera;
    camera.hidden = !!view.camera;
  }

  function setSheet(before?: View) {
    const changed = put(sheet, sheetHtml(view));
    // Changed in place: replacing a held button would lose the release.
    const big = sheet.querySelector(".talk-big");
    if (big) big.textContent = holdLabel(view);
    // A new screen takes the focus, for the keyboard and for screen readers.
    if (
      changed &&
      sheet.innerHTML &&
      before &&
      (before.screen !== view.screen || !asks(before))
    )
      (
        sheet.querySelector<HTMLElement>("[data-first]") ??
        sheet.querySelector("h1")
      )?.focus({ preventScroll: true });
  }

  function show(next: View) {
    const before = shown ? view : undefined;
    [view, shown] = [next, true];
    setStage();
    document.title = titleOf(view);
    setText(status, statusOf(view));
    setMode(view);
    put(record, recordHtml(view));
    parts.mark.hidden = !view.recording;
    put(now, nowHtml(view));
    put(words, wordsHtml(view));
    put(notice, noticeHtml(view));
    // Words that stay to be read stand above the notice.
    words.style.marginBottom =
      view.notice && notices[view.notice].reads
        ? `${notice.offsetHeight + 8}px`
        : "";
    put(hands, handsHtml(view));
    setCamera();
    const { label, title } = talkButton(view);
    setText(talk, label);
    talk.title = title;
    setSheet(before);
  }
  return { show, stage: parts.stage, typing, loud };
}

// Only what is different is written, so that a screen reader says it once.
function setText(part: HTMLElement, text: string) {
  if (part.textContent !== text) part.textContent = text;
}

function setMode(view: View) {
  const mode = document.querySelector<HTMLElement>(".line1 .mode");
  if (!mode) return;
  mode.hidden = view.screen !== "home";
  setText(
    mode,
    view.mode === "local" ? "本地" : view.mode === "cloud" ? "云端" : "离线",
  );
}

function partsOf(root: HTMLElement) {
  const the = <T extends HTMLElement>(selector: string): T => {
    const found = root.querySelector<T>(selector);
    if (!found) throw new Error(`${selector} is not in the frame`);
    return found;
  };
  return {
    scene: the<HTMLCanvasElement>(".scene"),
    stage: the(".stage"),
    status: the(".status"),
    mode: the(".mode"),
    record: the(".record"),
    mark: the(".mark"),
    now: the(".now"),
    words: the(".words"),
    notice: the(".notice"),
    hands: the(".hands"),
    me: the(".me"),
    video: the<HTMLVideoElement>(".me video"),
    camera: the(".bar .camera"),
    sheet: the(".sheet"),
    talk: the<HTMLButtonElement>(".talk"),
    text: the<HTMLInputElement>(".type input"),
  };
}

// The bar in the settings: from a whisper of the room, 0, to a loud voice, 1.
function loud(rms: number) {
  const bar = document.querySelector<HTMLElement>(".loud i");
  if (!bar) return;
  const now = Math.min(
    1,
    Math.max(0, 1 + (20 * Math.log10(rms + 1e-6) + 10) / 45),
  );
  const before = Number(bar.style.getPropertyValue("--loud"));
  bar.style.setProperty("--loud", Math.max(now, before - 0.06).toFixed(2));
}
