// The guides through the settings of the browser and the system, and the states
// in which nothing else can be done.
import {
  type BlockId,
  type GuideId,
  blocks,
  forBrowser,
  guideButtons,
  guides,
} from "../../texts/index.ts";
import { button, h1, row } from "../html.ts";

const browserName = () =>
  /\bEdg\//.test(navigator.userAgent) ? "Edge" : "Chrome";

/** One guide, step by step. */
export function guideHtml(id: GuideId): string {
  const { title, steps } = guides[id];
  const named = (s: string) => forBrowser(s, browserName());
  const all = steps.map((s) => `<li>${named(s)}</li>`).join("");
  return `<div class="ask">${h1(named(title))}<ol>${all}</ol>${row(button("open-system", guideButtons.open, "main"), button("guide-done", guideButtons.done, "quiet"))}</div>`;
}

/** Why she cannot be here, over the whole window. */
export function blockHtml(id: BlockId): string {
  const { title, say, act } = blocks[id];
  return `<div class="first">${h1(title)}<p>${say}</p>${act ? row(button("unblock", act, "main")) : ""}</div>`;
}
