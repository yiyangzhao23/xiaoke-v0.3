// The microphone, as far as the player notices it: opening it, holding the
// button to talk, listening by itself, and what to do when nothing is heard.
// How sound is taken and sent is in page/src/sound and page/src/talk.
import { talking } from "../../screens/index.ts";
import type { Trouble } from "../../sound/index.ts";
import { type NoticeId, notices, said } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses } from "../tables.ts";

/** The microphone. */
export type Microphone = Readonly<{
  allowed(): boolean; // the browser lets us use one, and she can hear here
  askBrowser(): Promise<void>; // whether the player has forbidden it before
  canHear(able: boolean): void; // whether hearing runs on this computer
  open(): Promise<boolean>;
  again(): Promise<void>; // not a sound came: tries it once more
  follow(): void; // listens by itself, or not, by what is shown
  // From the talk; each is explained in page/src/talk.
  lost(what: Trouble): void;
  missed(): void;
  uses(name?: string, instead?: boolean): void;
  presses: Presses<
    "mic-offer" | "try-mic" | "talk-start" | "talk-end" | "listen-toggle"
  >;
  fixes: Fixes<"micGone" | "noSound">;
}>;

const troubles = {
  gone: "micGone",
  blocked: "micBlocked",
  nothing: "noSound",
} as const satisfies Record<Trouble, NoticeId>;
const its: readonly (NoticeId | undefined)[] = Object.values(troubles);

/** Makes this part of the app. */
export function createMicrophone(app: App): Microphone {
  let denied = false;
  let able = true; // she can hear on this computer
  // The browser's first question takes the pointer off the button. A press
  // released meanwhile must not start a turn nobody is holding.
  let holding = false;
  let presses = 0;
  const troubled = () => its.includes(app.view.notice);

  // Whether she listens by herself follows from the view alone.
  function follow() {
    const { view, talk } = app;
    const wanted =
      (view.screen === "home" || view.screen === "settings") &&
      talking(view) === "auto" &&
      !view.deaf &&
      !(view.notice && notices[view.notice].stuck);
    if (!wanted) return talk.listen(false);
    if (talk.hasMic()) return talk.listen(true);
    if (troubled()) return; // until something changes
    void open().then((ok) => ok && follow());
  }
  async function open(): Promise<boolean> {
    try {
      await app.talk.microphone();
      if (denied) {
        denied = false;
        app.settings.show();
      }
      return true;
    } catch (e) {
      const none = e instanceof Error && e.name === "NotFoundError";
      denied = !none;
      if (!troubled()) app.notices.show(none ? "micGone" : "micBlocked");
      app.settings.show();
      return false;
    }
  }
  // Not the least sound came while the player spoke. That is no fault of the
  // player's voice: it is tried again before anybody is asked to do something.
  async function again() {
    const before = app.view.microphone;
    if (await app.talk.hearAgain()) {
      const now = app.view.microphone;
      app.change({
        said: now === before ? said.tookAgain : said.tookOther(`${now}`),
      });
    } else if (!troubled()) app.notices.show("noSound");
  }

  async function hold() {
    const { talk } = app;
    holding = true;
    const press = ++presses;
    talk.pressed(); // what is said from here on is kept
    if (!talk.hears()) app.change({ readies: true });
    const ok = await ready();
    if (press !== presses) return; // pressed again meanwhile
    app.change({ readies: false });
    if (!ok || !holding) return talk.forget();
    app.offers.drop();
    app.change({ said: undefined, heard: undefined, offer: undefined });
    talk.startTalk();
  }
  async function ready(): Promise<boolean> {
    const { talk } = app;
    if (!talk.hasMic()) {
      if (!(await open())) return false;
      if (!holding) app.words.say(said.holdAgain);
    }
    void talk.audio();
    // It is known to be away: better to wait for it than to hear half.
    if (talk.hears() || (await talk.hearAgain())) return true;
    if (!troubled()) app.notices.show("noSound");
    return false;
  }
  function letGo() {
    holding = false;
    if (app.view.readies) app.change({ readies: false });
    app.talk.letGo();
  }
  async function useIt() {
    void app.settings.save({
      typing: false,
      ...(app.view.playing && { playTalk: "auto" }),
    });
    if (await open()) app.words.say(said.hearsYou);
  }

  return {
    allowed: () => !denied && able,
    async askBrowser() {
      try {
        const name = "microphone" as PermissionName;
        const { state } = await navigator.permissions.query({ name });
        denied = state === "denied";
      } catch {
        // Older browsers say so only when asked.
      }
    },
    canHear: (now) => void (able = now),
    open,
    again,
    follow,
    lost(what) {
      if (what === "blocked") denied = true;
      app.notices.show(troubles[what]);
      app.settings.show();
    },
    missed: () => app.change({ said: said.missed }),
    uses(name, instead) {
      const chosen = () => !!app.settings.prefs.microphone;
      app.change({
        microphone: name,
        ...(instead && { said: said.uses(`${name}`, chosen()) }),
      });
      // It came back by itself.
      if (name !== undefined && troubled()) app.notices.settle();
    },
    presses: {
      "mic-offer": () => void useIt(),
      "try-mic": () => void open(),
      "talk-start": () => void hold(),
      "talk-end": letGo,
      "listen-toggle": () => app.change({ deaf: !app.view.deaf }),
    },
    fixes: { micGone: () => void again(), noSound: () => void again() },
  };
}
