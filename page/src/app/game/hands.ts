// Helping with the mouse: she asks, the player says yes, she says what she does
// and can be stopped. Only a click in this window starts it. What she does and
// where is worked out in the program.
import type { Act } from "../../talk/index.ts";
import { said } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Presses } from "../tables.ts";

/** Her hands. */
export type Hands = Readonly<{
  act(how: Act): void; // how far she is with it
  askAgain(): void; // the player asks once more for the same
  presses: Presses<"permit" | "act-yes" | "act-no" | "act-stop" | "wait-off">;
}>;

/** Makes this part of the app. */
export function createHands(app: App): Hands {
  let asked = 0; // the number of her question
  let goal = ""; // what she was last asked to do

  function act(a: Act) {
    switch (a.state) {
      case "permit":
        goal = app.view.lines.filter((l) => l.who === "you").at(-1)?.text ?? "";
        return app.change({ permit: true });
      case "blocked":
        return app.change({ permit: undefined, notice: "actBlocked" });
      case "confirm":
        return confirm(a);
      // Whichever comes first after the player's yes.
      case "wait":
      case "soon":
        return app.change({
          confirm: undefined,
          acting: a.state,
          said: undefined,
          heard: undefined,
        });
      case "step":
        return app.change({ acting: a.step, said: a.say, heard: undefined });
      case "off":
        return app.change({
          ...(a.say && { said: a.say }),
          confirm: undefined,
          permit: undefined,
          acting: undefined,
        });
    }
  }
  function confirm(a: Act) {
    const { id = 0, task = "", how = "", texts = [], picture = "" } = a;
    asked = id;
    app.change({
      permit: undefined,
      ask: undefined,
      guide: undefined,
      notice: undefined,
      screen: "home",
      confirm: {
        task,
        how,
        texts,
        picture,
        x: a.click ? a.x : undefined,
        y: a.click ? a.y : undefined,
      },
    });
  }

  return {
    act,
    askAgain() {
      if (goal) app.talk.sendText(goal);
    },
    presses: {
      permit() {
        app.talk.send({ type: "act-permit" });
        app.change({ permit: undefined });
        app.words.say(said.systemAsks);
      },
      "act-yes": () => app.talk.send({ type: "act-yes", id: asked }),
      "act-no"() {
        app.talk.send({ type: "act-no" });
        app.change({ confirm: undefined, permit: undefined });
      },
      "act-stop": () => app.talk.send({ type: "act-stop" }),
      "wait-off": (id) => app.talk.send({ type: "wait-off", id: Number(id) }),
    },
  };
}
