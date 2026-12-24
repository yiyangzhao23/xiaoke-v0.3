// The key that pays for her: typed or from signing in, changed, forgotten, or
// refused by the service. The program keeps it; here it only passes through.
import {
  type SignIn,
  beginSignIn,
  cancelSignIn,
  deleteKey,
  getKeyLeft,
  putKey,
  unanswered,
} from "../../program/index.ts";
import type { NoticeId } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses } from "../tables.ts";

/** The key. */
export type Key = Readonly<{
  left(): number | undefined; // dollars that it may still spend, if known
  askLeft(): Promise<void>;
  signOut(): void; // there is none any more: ask for one
  // The account may not use this model: with one notice for all of them.
  refused(model: string, notice: "modelRefused" | "allRefused"): void;
  presses: Presses<
    | "login"
    | "login-cancel"
    | "key"
    | "key-cancel"
    | "other-key"
    | "top-up"
    | "topped-up"
    | "logout"
  >;
  fixes: Fixes<
    | "noMoney"
    | "modelRefused"
    | "allRefused"
    | "loginRefused"
    | "signedOut"
    | "keyBad"
    | "notCleared"
  >;
}>;

const site = "https://openrouter.ai/settings";
const openSite = (page: "credits" | "privacy") =>
  void window.open(`${site}/${page}`, "_blank");
// How signing in ended, if not well.
const failures: Readonly<Partial<Record<SignIn, NoticeId>>> = {
  unreachable: "offline",
  unsaved: "notSaved",
};

/** Makes this part of the app. */
export function createKey(app: App): Key {
  let left: number | undefined;
  let barred: string[] = []; // the models that the account may not use
  let signing = 0; // the timer that asks how signing in goes

  // The tab is opened inside the click, or the browser would block it.
  async function signIn() {
    const tab = window.open("about:blank", "_blank");
    app.change({ screen: "login", waiting: true, notice: undefined });
    const got = await beginSignIn();
    if (!tab || !got.ok) {
      tab?.close();
      return app.change({ waiting: false, notice: "loginRefused" });
    }
    tab.opener = null;
    tab.location.href = got.value.url;
    clearInterval(signing);
    signing = window.setInterval(() => void signedIn(), 1000);
  }
  async function signedIn() {
    await app.settings.read().catch(() => undefined);
    const how = app.settings.status.signIn;
    if (!how || how === "waiting") return;
    clearInterval(signing);
    if (how === "in") return begin();
    app.change({ waiting: false });
    app.notices.show(failures[how] ?? "loginRefused");
  }
  async function take(key: string) {
    app.change({ checking: true, notice: undefined });
    const got = await putKey(key);
    app.change({ checking: false });
    if (!got.ok)
      return app.notices.show(
        got.status === 400
          ? "keyBad"
          : got.status === 402
            ? "noMoney"
            : "notSaved",
      );
    await app.settings.read();
    begin();
  }
  // There is a key, from the sign-in or typed: she goes on where she was.
  function begin() {
    barred = [];
    app.talk.send({ type: "key" });
    app.arrival.arrive();
    app.game.look();
    // The keychain did not take the key: she says so instead of keeping it
    // elsewhere.
    if (app.settings.status.store === "session") app.notices.show("notSaved");
  }
  function signOut() {
    if (app.game.shared()) app.game.stop();
    app.camera.close();
    app.change({ screen: "login", waiting: false, notice: undefined });
  }
  async function forget() {
    const got = await deleteKey();
    if (unanswered(got)) return;
    await app.settings.read();
    if (got.ok && app.settings.status.state === "absent") return signOut();
    app.change({ screen: "home" });
    app.notices.show("notCleared");
  }
  const another = () =>
    app.change({
      screen: "login",
      instead: app.settings.status.state === "present",
      ask: undefined,
      notice: undefined,
    });

  return {
    left: () => left,
    async askLeft() {
      const got = await getKeyLeft();
      left = got.ok ? (got.value.left ?? undefined) : undefined;
      app.settings.show();
    },
    signOut,
    refused(model, notice) {
      if (!barred.includes(model)) barred.push(model);
      app.change({ about: barred.join("、") });
      app.notices.show(notice);
    },
    presses: {
      login: () => void signIn(),
      "login-cancel"() {
        clearInterval(signing);
        void cancelSignIn();
        app.change({ waiting: false, notice: undefined });
      },
      key: (key = "") => void take(key),
      "key-cancel": () => app.arrival.arrive(),
      "other-key": another,
      "top-up": () => openSite("credits"),
      "topped-up"() {
        app.change({ ask: undefined });
        app.game.look();
      },
      logout: () => void forget(),
    },
    fixes: {
      noMoney: () =>
        app.change({
          ask: "money",
          ...(app.game.shared() && { playing: "paused" }),
        }),
      modelRefused: () => openSite("privacy"),
      allRefused: () => openSite("privacy"),
      loginRefused: () => void signIn(),
      signedOut: another,
      keyBad: another,
      notCleared: () => void forget(),
    },
  };
}
