// From the first start to the first word: the download, the key and signing in,
// and how the player would like to talk.
import { greet, login, meet, notices } from "../../texts/index.ts";
import { button, h1, row, submits } from "../html.ts";
import type { View } from "../view.ts";

/** Her files are being fetched. */
export function meetHtml(v: View): string {
  const p = Math.round((v.progress ?? 0) * 100);
  const n = v.notice && notices[v.notice];
  const bar = `<div class="bar-line" role="progressbar" aria-label="${meet.progress}" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>`;
  if (n)
    return `<div class="first">${h1(meet.failed)}<p>${meet.goesOn(n.say)}</p>${bar}${row(button("fix", n.act, "main"))}</div>`;
  return `<div class="first">${h1(meet.title)}<p>${meet.size(v.size)}</p>${bar}<p class="small">${meet.figure}</p></div>`;
}

/** The player gives a key, or signs in for one. */
export function loginHtml(v: View): string {
  if (v.waiting)
    return `<div class="first">${h1(login.waiting)}<p>${login.agree}</p>${row(button("login", login.again, "main"), button("login-cancel", login.back, "quiet"))}</div>`;
  const begin = `<button class="main" ${v.checking ? "disabled" : ""}>${v.checking ? login.checking : login.begin}</button>`;
  const field = `<input id="key" name="key" class="secret" autocomplete="off" spellcheck="false" placeholder="sk-or-…" data-first>`;
  const back = v.instead ? button("key-cancel", login.back, "quiet") : "";
  return `<form class="first" ${submits("key")}>${h1(login.title)}<label for="key">${login.key}</label>${row(field, begin)}<p class="small">${login.kept}</p>${row(button("login", login.signIn, "quiet"), back)}</form>`;
}

/** Talk or type? And then the first try. */
export function greetHtml(v: View): string {
  if (v.greeting === "try")
    return `<div class="first">${h1(greet.try)}${row(`<button type="button" class="main talk-big" data-hold>${greet.talk}</button>`)}<p class="small">${button("skip-voice", greet.typeInstead, "link")}</p></div>`;
  return `<div class="first">${h1(greet.title)}<p>${greet.hold}</p>${row(button("mic", greet.microphone, "main"), button("skip-voice", greet.type, "quiet"))}</div>`;
}
