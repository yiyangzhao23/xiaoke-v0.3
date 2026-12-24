// How she arrives: her files are fetched, a key is asked for if there is none,
// and the first time she asks how the player would like to talk.
import { type Files, fetchFiles, getFiles } from "../../program/index.ts";
import type { View } from "../../screens/index.ts";
import { said } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses } from "../tables.ts";

/** Her arrival. */
export type Arrival = Readonly<{
  // How far her files are. Missing ones are fetched, and shown while they
  // come; `again` goes on after a failure.
  files(again?: boolean): Promise<Files | undefined>;
  next(): View["screen"]; // the screen on which she goes on
  arrive(): void; // goes there
  presses: Presses<"mic" | "skip-voice">;
  fixes: Fixes<"avatarFailed" | "diskFull">;
}>;

/** Makes this part of the app. */
export function createArrival(app: App): Arrival {
  let polling = 0;

  // One download for her body and what she hears with.
  async function files(again = false): Promise<Files | undefined> {
    clearTimeout(polling);
    const got = await (again ? fetchFiles() : getFiles());
    if (!got.ok) return;
    const f = got.value;
    app.microphone.canHear(!f.earUnable);
    if (f.avatar && (f.ear || f.earUnable)) {
      if (app.view.screen === "meet") {
        app.change({ progress: 1, notice: undefined });
        await app.her.dress();
        arrive();
      }
      return f;
    }
    if (app.view.screen !== "meet")
      app.change({
        screen: "meet",
        progress: 0,
        notice: undefined,
        body: false,
      });
    if (f.state === "failed") {
      app.change({
        progress: f.done / f.total,
        notice: f.problem === "full" ? "diskFull" : "avatarFailed",
      });
      return f;
    }
    if (f.state !== "working" && !again) return files(true);
    app.change({
      progress: f.done / f.total,
      size: Math.round(f.total / 1e6),
      notice: undefined,
    });
    polling = window.setTimeout(() => void files(), 500);
    return f;
  }

  // Where she goes on: one thing at a time.
  function next(): View["screen"] {
    const { status, prefs } = app.settings;
    if (status.state === "absent") return "login";
    return prefs.met ? "home" : "greet";
  }
  function arrive() {
    const screen = next();
    app.change({
      screen,
      greeting: "ask",
      waiting: false,
      instead: false,
      notice: undefined,
    });
    if (screen === "greet" && !app.view.settings.mic) typeInstead();
    if (screen === "home" && !app.view.said) app.words.say(said.hello);
  }
  function typeInstead() {
    const typing = app.view.greeting !== "try";
    void app.settings.save({ met: true, typing });
    app.change({ screen: "home", notice: undefined });
    app.words.say(said.hello);
  }
  async function tryTalking() {
    const ok = await app.microphone.open();
    void app.talk.audio();
    if (ok) app.change({ greeting: "try", notice: undefined });
  }

  return {
    files,
    next,
    arrive,
    presses: { mic: () => void tryTalking(), "skip-voice": typeInstead },
    fixes: {
      avatarFailed: () => void files(true),
      diskFull: () => void files(true),
    },
  };
}
