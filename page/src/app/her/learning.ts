// New movements: whether she may learn them, and what she has learnt. The book
// itself is in the program; her body gets a copy of it.
import type { Learnt } from "@xiaoke/body";
import { putLearns, unanswered } from "../../program/index.ts";
import type { App } from "../app.ts";
import type { Presses, Sets } from "../tables.ts";

/** What she learns. */
export type Learning = Readonly<{
  book(moves: Learnt): void; // all that she has learnt, by name
  presses: Presses<"forget-ask" | "forget-not" | "forget">;
  sets: Sets<"learns">;
}>;

/** Makes this part of the app. */
export const createLearning = (app: App): Learning => ({
  book(moves) {
    app.her.body()?.learn(moves);
    app.change({ learnt: Object.keys(moves) });
  },
  presses: {
    "forget-ask": (name) => app.change({ forget: name }),
    "forget-not": () => app.change({ forget: undefined }),
    forget(name = "") {
      app.change({ forget: undefined });
      app.talk.send({ type: "forget", name });
    },
  },
  sets: {
    learns: (on) =>
      void putLearns(on === "on" ? "on" : "off").then((got) =>
        unanswered(got) ? undefined : app.settings.read(),
      ),
  },
});
