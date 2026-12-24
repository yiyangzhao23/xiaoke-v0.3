// The questions asked over her picture, one at a time: how to talk while
// playing, quitting, a note, all that was said, no money left, and her hands.
import {
  confirm,
  leaves,
  lines,
  mark,
  money,
  permit,
  quit,
  recorded,
  talkWhilePlaying,
} from "../../texts/index.ts";
import { button, esc, h1, row, submits } from "../html.ts";
import type { Confirm, View } from "../view.ts";

// Whether anything of this talk stays, once she is closed.
const kept = (v: View, not: string) =>
  v.recording
    ? `${recorded}<span class="path">${esc(v.recording)}</span>`
    : not;

/** What is asked in View.ask. */
export function askHtml(v: View, ask: NonNullable<View["ask"]>): string {
  switch (ask) {
    case "talk":
      return talkHtml(v);
    case "quit":
      return `<div class="ask">${h1(quit.title)}<p>${kept(v, quit.notKept)}</p>${row(button("quit", quit.yes, "main"), button("stay", quit.no, "quiet"))}</div>`;
    case "mark":
      return `<form class="ask" ${submits("mark-text")}>${h1(mark.title)}<label>${mark.write}<input maxlength="180" autocomplete="off" data-first></label>${row(`<button class="main">${mark.yes}</button>`, button("stay", mark.no, "quiet"))}</form>`;
    case "lines":
      return linesHtml(v);
    case "money":
      return `<div class="ask">${h1(money.title)}<p>${money.what}</p>${row(button("topped-up", money.done, "main"), button("other-key", money.other, "quiet"), button("top-up", money.go, "quiet"))}</div>`;
  }
}

function talkHtml(v: View): string {
  const t = talkWhilePlaying;
  const free = v.settings.mic;
  const auto = button("play-auto", free ? t.auto : t.autoAsks, "main");
  const other = free
    ? button("play-hold", t.hold, "quiet")
    : button("play-type", t.type, "quiet");
  return `<div class="ask">${h1(t.title)}<p>${t.how}${free ? "" : t.asksFirst}</p><p>${leaves(v.settings.chatty)}</p>${row(auto, other)}</div>`;
}

function linesHtml(v: View): string {
  const all = v.lines
    .map(
      ({ who, text }) =>
        `<li class="${who}"><span class="who">${lines.who[who]}</span>${esc(text)}</li>`,
    )
    .join("");
  return `<div class="ask">${h1(lines.title)}<ul class="lines" tabindex="0" aria-label="${lines.label}">${all}</ul><p class="small">${kept(v, lines.notKept)}</p>${row(button("stay", lines.close, "main"))}</div>`;
}

/** The system is going to ask whether she may use the mouse. */
export const permitHtml = (): string =>
  `<div class="ask">${h1(permit.title)}<p>${permit.twice}</p><p>${permit.notYet}</p>${row(button("permit", permit.yes, "main"), button("act-no", permit.no, "quiet"))}</div>`;

/** What she would do with the mouse, on a picture of the window. */
export function confirmHtml(c: Confirm): string {
  const spot =
    c.x === undefined ? "" : `<i style="left:${c.x}%;top:${c.y}%"></i>`;
  const types = c.texts.length
    ? `<p>${confirm.types(c.texts.map(esc))}</p>`
    : "";
  return `<div class="ask wide">${h1(esc(c.task))}<figure><img src="${c.picture}" alt="${confirm.picture}">${spot}</figure>${types}<p>${esc(c.how)}${confirm.hand}</p><p class="small">${confirm.here}</p>${row(button("act-yes", confirm.yes, "main"), button("act-no", confirm.no, "quiet"))}</div>`;
}
