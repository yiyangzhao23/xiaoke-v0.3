// The notice: one line about something that went wrong, and its button. While
// her files are fetched it stands in sheets/arrival.ts instead; the settings
// show none.
import { dismiss, notices, understood } from "../texts/index.ts";
import { button, esc, presses } from "./html.ts";
import { noticeText } from "./status.ts";
import type { View } from "./view.ts";

/** The notice, or "" when there is none to be seen. */
export function noticeHtml(v: View): string {
  if (!v.notice || v.screen === "settings" || v.screen === "meet") return "";
  const { say, act } = notices[v.notice];
  const away =
    act === understood
      ? ""
      : `<button type="button" class="quiet" ${presses("dismiss")} aria-label="${dismiss.long}">${dismiss.label}</button>`;
  return `<p>${esc(noticeText(v, say))}</p>${button("fix", act, "main")}${away}`;
}
