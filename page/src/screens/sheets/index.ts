// The sheet: the one question or the one page that lies over her picture.
import type { View } from "../view.ts";
import { greetHtml, loginHtml, meetHtml } from "./arrival.ts";
import { askHtml, confirmHtml, permitHtml } from "./dialogs.ts";
import { blockHtml, guideHtml } from "./guides.ts";
import { settingsHtml } from "./settings.ts";

/** Whether there is a question over the screen. */
export const asks = (v: View): boolean =>
  !!(v.confirm || v.permit || v.guide || v.ask);

/** The question, or the screen itself; "" when only she is to be seen. */
export function sheetHtml(v: View): string {
  if (v.guide) return guideHtml(v.guide);
  if (v.ask) return askHtml(v, v.ask);
  if (v.permit) return permitHtml();
  if (v.confirm) return confirmHtml(v.confirm);
  switch (v.screen) {
    case "meet":
      return meetHtml(v);
    case "login":
      return loginHtml(v);
    case "greet":
      return greetHtml(v);
    case "blocked":
      return v.block ? blockHtml(v.block) : "";
    case "settings":
      return settingsHtml(v);
    case "home":
      return "";
  }
}
