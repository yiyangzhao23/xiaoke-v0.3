// What the player has chosen, as the program keeps it: read, shown, changed and
// saved. The key is in key.ts, services of their own in services.ts, her voices
// in talking/voice.ts, new movements in her/learning.ts.
import {
  type Chatty,
  type PlaceFor,
  type Prefs,
  type Settings as Status,
  type Talking,
  getSettings,
  putPrefs,
} from "../../program/index.ts";
import { keys, notices, usual } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses, Sets } from "../tables.ts";

/** The settings. `status` and `prefs` are there after the first `read`. */
export type Settings = Readonly<{
  status: Status; // all that the program told last
  prefs: Prefs; // what the player has chosen
  read(): Promise<void>; // asks the program; fails if it does not answer
  show(): void; // puts all of it into the View, and to work
  save(part: Partial<Prefs>): Promise<void>;
  capped(): Promise<void>; // the hour's limit is met
  presses: Presses<"settings" | "settings-done">;
  sets: Sets<
    | "chatty"
    | "volume"
    | "microphone"
    | "place"
    | "talk"
    | "playTalk"
    | "hourCap"
  >;
  fixes: Fixes<"nearCap" | "hourCap">;
}>;

// What the settings say about the key.
function keyLine({ state, store }: Status): string {
  if (state === "unknown") return keys.unknown;
  if (state === "absent") return keys.none;
  return store === "keychain" || store === "file" || store === "session"
    ? keys[store]
    : keys.somewhere;
}

/** Makes this part of the app. */
export function createSettings(app: App): Settings {
  let status: Status;
  let prefs: Prefs;

  async function read() {
    const got = await getSettings();
    if (!got.ok) throw new Error(`the settings: ${got.status}`);
    status = got.value;
    prefs = status.prefs;
    show();
  }
  function show() {
    const { models, spent } = status;
    const { chat, hear, voice, judge } = models.slots;
    const { view } = app;
    app.change({
      settings: {
        chatty: prefs.level,
        voice: models.voice,
        voices: models.voices,
        modelsWrong: models.wrong,
        learns: models.learns,
        volume: prefs.volume,
        microphone: prefs.microphone,
        place: prefs.place,
        talk: prefs.talk,
        playTalk: prefs.playTalk || undefined,
        hourCap: prefs.hourCap,
        mic: !prefs.typing && app.microphone.allowed(),
        spentHour: spent.hour,
        spentToday: spent.today,
        left: app.key.left(),
        account: keyLine(status),
        avatar: prefs.avatar || usual.title,
        // While they are being filled in, what is typed counts.
        slots: view.advancedOpen
          ? view.settings.slots
          : { chat, hear, voice, judge },
      },
    });
    app.talk.level(prefs.level);
    app.talk.volume(prefs.volume / 100);
    app.talk.chooseMic(prefs.microphone);
    app.her.goTo(prefs.place);
    app.local.refresh();
  }
  async function save(part: Partial<Prefs>) {
    Object.assign(prefs, part);
    show();
    const got = await putPrefs(part);
    if (got.ok) prefs = got.value;
  }

  function raiseCap(hourCap: number) {
    void save({ hourCap });
    // More room under the limit: she may go on.
    const { notice, settings } = app.view;
    if (notice !== "hourCap" && notice !== "nearCap") return;
    if (hourCap <= settings.spentHour) return;
    app.notices.settle();
    if (app.view.playing === "held") app.game.look();
  }
  function open() {
    void read();
    void app.key.askLeft();
    const { notice } = app.view;
    app.change({
      screen: "settings",
      forget: undefined,
      notice: notice && notices[notice].stuck ? notice : undefined,
    });
  }

  return {
    get status() {
      return status;
    },
    get prefs() {
      return prefs;
    },
    read,
    show,
    save,
    async capped() {
      await read().catch(() => undefined);
      app.notices.show("hourCap");
    },
    presses: {
      settings: open,
      "settings-done"() {
        app.change({
          screen: "home",
          advancedOpen: false,
          advanced: undefined,
        });
        show(); // what was filled in but not saved is dropped
      },
    },
    // The values are those of the choices in screens/sheets/settings.ts.
    sets: {
      chatty: (level) => void save({ level: level as Chatty }),
      volume: (volume) => void save({ volume: Number(volume) }),
      microphone: (microphone) => void save({ microphone }),
      place: (place) => void save({ place: place as PlaceFor }),
      talk: (talk) => void save({ talk: talk as Talking }),
      playTalk: (playTalk) => void save({ playTalk: playTalk as Talking }),
      hourCap: (dollars) => raiseCap(Number(dollars)),
    },
    fixes: {
      nearCap: open,
      hourCap() {
        app.change({ notice: "hourCap" }); // it holds until there is more room
        open();
      },
    },
  };
}
