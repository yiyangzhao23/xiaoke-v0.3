// The connection with the program, and the states in which nothing else can be
// done, so that they take the whole window: it is gone, she is in another
// window, this browser cannot show her, or she was told to go.
import { quit } from "../../program/index.ts";
import type { BlockId } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Presses } from "../tables.ts";

/** The connection. */
export type Connection = Readonly<{
  block(id: BlockId): void; // shows this over the whole window
  // The socket is open, or closed; taken: another window has her now.
  open(on: boolean, taken: boolean): void;
  presses: Presses<"unblock" | "quit-ask" | "quit">;
}>;

const again = 1000; // so soon the page tries to come back, in milliseconds
const patience = 4000; // and after so long it says that she is gone

/** Makes this part of the app. */
export function createConnection(app: App): Connection {
  let lost = 0; // the timer that runs since the connection was lost
  let leaving = false;
  const away = () =>
    !leaving && app.view.block !== "twice" && !app.talk.seen.connected;

  function block(id: BlockId) {
    app.change({
      screen: "blocked",
      block: id,
      notice: undefined,
      ask: undefined,
      confirm: undefined,
      permit: undefined,
      guide: undefined,
      acting: undefined,
    });
  }
  function open(on: boolean, taken: boolean) {
    if (on || taken) {
      clearTimeout(lost);
      lost = 0;
    }
    if (taken) {
      app.game.stop();
      app.camera.close();
      app.talk.closeMic();
      return block("twice");
    }
    if (on) {
      if (app.view.block === "gone" || app.view.block === "twice")
        app.change({ screen: app.arrival.next(), block: undefined });
      return app.change({ doing: "rest" });
    }
    app.change({
      doing: "rest",
      acting: undefined,
      confirm: undefined,
      permit: undefined,
    });
    if (leaving) return;
    setTimeout(() => {
      if (away()) app.talk.connect();
    }, again);
    // Counted from the first loss, not from each try to come back.
    lost ||= window.setTimeout(() => {
      if (away()) block("gone");
    }, patience);
  }

  return {
    block,
    open,
    presses: {
      unblock() {
        const { block } = app.view;
        if (block === "browser")
          window.open("https://www.google.com/chrome/", "_blank");
        else if (block === "graphics") location.reload();
        else app.talk.connect(true);
      },
      "quit-ask": () => app.change({ screen: "home", ask: "quit" }),
      quit() {
        leaving = true;
        app.game.stop();
        app.camera.close();
        app.talk.close();
        void quit();
        block("bye");
      },
    },
  };
}
