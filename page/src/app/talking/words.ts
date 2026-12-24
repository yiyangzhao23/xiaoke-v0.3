// What is said between them, as it stands on the page: the last words of each,
// the list of all of them, and the notes on them. Nothing of it is stored here.
import type { State } from "../../program/index.ts";
import { type Line, type View, talking } from "../../screens/index.ts";
import type { Ended } from "../../talk/index.ts";
import { notices, said } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses } from "../tables.ts";
import { showFailure } from "./failures.ts";

/** The words. */
export type Words = Readonly<{
  say(text: string): void; // she says this on the page, and offers nothing
  // From the talk; each is explained in page/src/talk.
  state(state: State["state"]): void;
  heard(text: string, whole: boolean): void;
  ended(turn: Ended): void;
  again(question: string): void;
  presses: Presses<"send" | "lines" | "mark" | "mark-text">;
  fixes: Fixes<"slow" | "busy">;
}>;

const doings: Readonly<Record<State["state"], View["doing"]>> = {
  idle: "rest",
  listening: "listen",
  thinking: "think",
  speaking: "speak",
};
// So long her words stay over a game, in milliseconds.
const stays = 9000;

/** Makes this part of the app. */
export function createWords(app: App): Words {
  let question = ""; // the last one, to ask it again
  let marked: number | undefined; // the turn the player is writing about
  let quieting = 0;
  const add = (lines: readonly Line[], line: Line) =>
    [...lines, line].slice(-60);

  function say(text: string) {
    app.offers.drop();
    app.change({ said: text, offer: undefined });
  }
  function state(now: State["state"]) {
    const doing = doings[now];
    clearTimeout(quieting);
    // A word said over a game does not stay in front of her.
    if (doing === "rest" && app.view.playing)
      quieting = window.setTimeout(
        () =>
          app.change({
            said: undefined,
            heard: undefined,
            offer: app.offers.lasting(),
          }),
        stays,
      );
    app.change({ doing });
  }
  function heard(text: string, whole: boolean) {
    question = text;
    let { lines } = app.view;
    if (whole) {
      // Said again in full, now that the rest has come.
      const i = lines.map((x) => x.who).lastIndexOf("you");
      if (i >= 0) lines = lines.slice(0, i);
    }
    app.offers.pass();
    if (app.view.screen === "greet") {
      void app.settings.save({ met: true });
      app.change({ screen: "home" });
    }
    const { notice, playing } = app.view;
    const stuck = notice && notices[notice].stuck;
    app.change({
      heard: text,
      said: undefined,
      offer: app.offers.lasting(),
      notice: stuck || playing === "held" ? notice : undefined,
      lines: add(lines, { who: "you", text }),
    });
  }
  function ended(e: Ended) {
    const { view } = app;
    if (e.said) {
      app.change({
        // While she waits for the hand or acts, older words stay away.
        ...(!view.acting && { said: e.said, heard: e.heard }),
        lines: add(view.lines, { who: "her", text: e.said }),
      });
    } else if (e.reason !== "slow" && e.reason !== "line")
      app.change({ said: undefined });
    if (e.reason === "empty" && app.view.doing !== "listen") {
      if (e.silent) return void app.microphone.again();
      // Listening by herself opens turns too; a cough needs no answer.
      if (talking(app.view) === "hold" || app.view.screen === "greet")
        app.notices.show("unheard");
      return;
    }
    if (e.failed) void showFailure(app, e.failed, e.heard);
    else if (e.said && !app.view.local) app.local.cloud();
  }
  const askAgain = () => app.talk.sendText(question);

  return {
    say,
    state,
    heard,
    ended,
    again(text) {
      question = text;
      // She says so herself, in this case.
      app.change({ notice: "slow" });
    },
    presses: {
      send: (text = "") => app.talk.sendText(text),
      lines: () => app.change({ ask: "lines" }),
      mark() {
        marked = app.talk.mark();
        if (marked) app.change({ ask: "mark" });
        else say(said.nothingToMark);
      },
      "mark-text"(text) {
        if (text) app.talk.mark(text, marked);
        app.change({ ask: undefined });
      },
    },
    fixes: { slow: askAgain, busy: askAgain },
  };
}
