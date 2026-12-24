// The one thing that she offers to do next, as a button under her words.
import { offers, tellMe } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Presses } from "../tables.ts";

/** Her offers. */
export type Offers = Readonly<{
  // Her answer about the picture held something back.
  hint(): void;
  // She asks whether to open this page; without a number, no longer.
  browse(id?: number, url?: string): void;
  lasting(): string | undefined; // what stays when the talk goes on: that question
  pass(): void; // the talk goes on
  drop(): void; // none is open any more; the caller takes the button away
  presses: Presses<"offer">;
}>;

/** Makes this part of the app. */
export function createOffers(app: App): Offers {
  let offered: (() => void) | undefined; // what the button does
  let browsing: number | undefined; // the number of her question

  return {
    hint() {
      if (app.view.playing !== "watching" || app.view.acting) return;
      offered = () => app.talk.sendText(tellMe);
      app.change({ offer: offers.tellMe });
    },
    browse(id, url = "") {
      browsing = id;
      offered = id ? () => app.talk.send({ type: "act-yes", id }) : undefined;
      app.change({ offer: id ? offers.open(url) : undefined });
    },
    lasting: () => (browsing ? app.view.offer : undefined),
    pass() {
      if (!browsing) offered = undefined;
    },
    drop() {
      offered = undefined;
    },
    presses: {
      offer() {
        const act = offered;
        offered = undefined;
        app.change({ offer: undefined });
        act?.();
      },
    },
  };
}
