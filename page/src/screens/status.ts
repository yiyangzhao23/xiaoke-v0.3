// What follows from the View alone: how talking works now, the light, the
// sentence at the top and the window's name. So none of them can claim
// something that is not so.
import type { Light } from "../place/index.ts";
import { notices, status, title } from "../texts/index.ts";
import type { View } from "./view.ts";

/** How talking works right now. */
export function talking(v: View): "hold" | "auto" | "none" {
  if (!v.settings.mic) return "none";
  if (v.playing && v.settings.playTalk === "type") return "none";
  const way = v.playing ? v.settings.playTalk : v.settings.talk;
  // Pausing rests her ears as well; holding the button still works.
  if (v.playing === "paused") return "hold";
  return way === "auto" ? "auto" : "hold";
}
const listens = (v: View) =>
  v.doing === "listen" ||
  (v.doing === "rest" && talking(v) === "auto" && !v.deaf);

/** Her ears: left open by themselves they stay open while she thinks and speaks. */
export const hears = (v: View): boolean =>
  v.doing === "listen" || (talking(v) === "auto" && !v.deaf);

/** The light around her. */
export function lightOf(v: View): Light {
  if (!v.body) return v.screen === "meet" ? "closed" : "away";
  if (v.screen === "blocked") return "away";
  if (
    v.screen === "home" &&
    (v.notice || (v.playing && v.playing !== "watching"))
  )
    return "away";
  if (listens(v) && (v.screen === "home" || v.screen === "greet"))
    return "listen";
  return v.doing === "think" ? "think" : v.doing === "speak" ? "speak" : "rest";
}

/** The sentence at the top. */
export function statusOf(v: View): string {
  if (v.screen === "greet") return v.doing === "listen" ? status.hears : "";
  if (v.screen !== "home") return "";
  if (v.acting) return withHands(v, v.acting);
  const n = v.notice && notices[v.notice];
  if (n?.now) {
    if (n.stuck || !v.playing || !hears(v)) return n.now;
    return n.blind ? status.hearsStill(n.now) : status.hearsToo(n.now);
  }
  if (v.playing === "paused") return paused(v);
  if (v.playing === "held") return status.held;
  if (v.playing) return watching(v);
  const also =
    (v.camera ? status.seesYou : "") + (hears(v) ? status.andHears : "");
  if (v.doing === "think") return status.thinks + also;
  if (v.doing === "speak") return status.speaks + also;
  if (v.doing === "listen") return status.hears;
  if (talking(v) === "auto") return v.deaf ? status.toldNotTo : status.byItself;
  return status.here + (v.camera ? status.seesYou : "");
}
function withHands(v: View, acting: NonNullable<View["acting"]>): string {
  if (v.held) return status.handsHeld;
  if (acting === "wait") return status.handsWait;
  if (acting === "soon") return status.handsSoon;
  return status.handsAt(acting);
}
function paused(v: View): string {
  if (v.doing === "listen") return status.pausedHears;
  if (v.doing === "think") return status.pausedThinks;
  return v.settings.mic && v.settings.playTalk === "auto"
    ? status.pausedDeaf
    : status.paused;
}
function watching(v: View): string {
  const sees = `${status.watches}${v.camera ? status.andYou : ""}${hears(v) ? status.andHears : ""}`;
  if (v.confirm) return status.asks(sees);
  return v.doing === "think" ? status.thinksToo(sees) : sees;
}

/** What a notice says, with the model that it is about. */
export const noticeText = (v: View, say: string): string =>
  say.replace("MODEL", v.about ?? "");

/**
 * The window's own name, seen in the list of windows while a game is in front,
 * and all there is when her voice fails.
 */
export function titleOf(v: View): string {
  if (v.screen !== "home") return title.usual;
  if (v.notice) return title.trouble(noticeText(v, notices[v.notice].say));
  if (v.confirm) return title.asks;
  if (v.acting) return title.acts;
  return v.playing === "watching" ? title.watches : title.usual;
}
