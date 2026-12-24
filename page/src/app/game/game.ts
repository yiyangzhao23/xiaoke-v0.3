// The window of the game that the player shares: choosing it, looking at it,
// pausing and stopping. How pictures are taken of it is in page/src/share.
import { type Watch, watchWindow } from "../../share/index.ts";
import { said } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses } from "../tables.ts";

/** The shared window. */
export type Game = Readonly<{
  shared(): boolean; // there is one, whether she looks at it or not
  share(): Promise<void>; // the player chooses one
  look(): void; // looks at it again after a problem or a pause, if there is one
  stop(): void;
  sight(black: boolean): void; // her first look at it is over
  // A picture of it as it is now, or of a part.
  fresh(part?: number[]): Promise<Uint8Array>;
  presses: Presses<
    | "play"
    | "play-auto"
    | "play-hold"
    | "play-type"
    | "play-stop"
    | "pause"
    | "resume"
  >;
  fixes: Fixes<"offline" | "shareRefused" | "gameClosed" | "black">;
}>;

/** Makes this part of the app. */
export function createGame(app: App): Game {
  let watch: Watch | undefined;

  function look() {
    if (!watch) return;
    app.talk.watch(watch.label);
    app.change({ playing: "watching", notice: undefined });
  }
  function stop() {
    watch?.stop();
    watch = undefined;
    app.talk.watch(undefined);
    app.change({
      playing: undefined,
      confirm: undefined,
      permit: undefined,
      acting: undefined,
    });
  }
  async function share() {
    void app.talk.audio();
    app.change({ ask: undefined, notice: undefined });
    if (!app.view.playing) app.words.say(said.choose);
    let next: Watch;
    try {
      next = await watchWindow(
        (jpeg) => app.view.playing !== "paused" && app.talk.small(jpeg),
        () => {
          stop();
          app.notices.show("gameClosed");
        },
      );
    } catch (e) {
      app.words.say("");
      const system = e instanceof Error && /system/i.test(e.message);
      if (!watch) app.notices.show(system ? "shareBlocked" : "shareRefused");
      return;
    }
    watch?.stop();
    watch = next;
    app.talk.watch(undefined);
    look();
    app.change({ said: undefined, heard: undefined });
    const { level } = app.settings.prefs;
    app.talk.say(level === "chatty" ? "seeing" : "seeingQuiet");
  }
  // The first game: how to talk during it was just asked.
  async function play(playTalk: "hold" | "auto" | "type") {
    const typing = playTalk !== "type" && { typing: false };
    void app.settings.save({ playTalk, ...typing });
    await share();
  }

  return {
    shared: () => !!watch,
    share,
    look,
    stop,
    sight(black) {
      if (black) app.notices.show("black");
      else if (app.view.notice === "black") look();
    },
    async fresh(part) {
      if (app.view.playing !== "watching" || !watch)
        throw new Error("not watching");
      return watch.fresh(part);
    },
    presses: {
      play() {
        if (app.settings.prefs.playTalk) void share();
        else app.change({ ask: "talk" });
      },
      "play-auto": () => void play("auto"),
      "play-hold": () => void play("hold"),
      "play-type": () => void play("type"),
      "play-stop"() {
        stop();
        app.change({ notice: undefined, heard: undefined });
        app.words.say(said.noLonger);
      },
      pause() {
        app.talk.watch(undefined);
        app.change({ playing: "paused", offer: undefined });
      },
      resume: look,
    },
    fixes: {
      offline: look,
      shareRefused: () => void share(),
      gameClosed: () => void share(),
      black: () => void share(),
    },
  };
}
