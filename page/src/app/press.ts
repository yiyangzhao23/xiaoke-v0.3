// What each button and each choice does, joined from all the parts of the app.
// Here are only the two that belong to no part: escape, and closing a question.
import type { Press, PressName, SetName } from "../screens/index.ts";
import type { App } from "./app.ts";
import type { Presses, Sets } from "./tables.ts";

/** Pressing: by a name of ours, or by the name in the HTML. */
export type Pressing = Readonly<{
  press(what: PressName, value?: string): void;
  byName: Press;
}>;

/** Joins the tables. The parts of the app must be there already. */
export function createPressing(app: App): Pressing {
  const presses: Presses<PressName> = {
    ...app.settings.presses,
    ...app.key.presses,
    ...app.services.presses,
    ...app.her.presses,
    ...app.learning.presses,
    ...app.arrival.presses,
    ...app.words.presses,
    ...app.offers.presses,
    ...app.voice.presses,
    ...app.microphone.presses,
    ...app.game.presses,
    ...app.camera.presses,
    ...app.hands.presses,
    ...app.notices.presses,
    ...app.guides.presses,
    ...app.connection.presses,
    escape,
    stay: () => app.change({ ask: undefined }),
  };
  const sets: Sets<SetName> = {
    ...app.settings.sets,
    ...app.services.sets,
    ...app.voice.sets,
    ...app.learning.sets,
    ...app.local.sets,
  };

  // Whatever lies on top goes first; with nothing there she stops talking.
  function escape() {
    const { acting, confirm, permit, guide, ask, screen } = app.view;
    if (acting) presses["act-stop"]();
    else if (confirm || permit) presses["act-no"]();
    else if (guide) app.change({ guide: undefined });
    else if (ask) app.change({ ask: undefined });
    else if (screen === "settings") presses["settings-done"]();
    else app.talk.hush();
  }

  return {
    press: (what, value) => presses[what](value),
    byName(what, value) {
      if (what.startsWith("set-")) {
        const name = what.slice(4);
        if (isOf(sets, name)) sets[name](value ?? "");
      } else if (isOf(presses, what)) presses[what](value);
    },
  };
}

const isOf = <Name extends string>(
  table: Readonly<Record<Name, unknown>>,
  name: string,
): name is Name => Object.hasOwn(table, name);
