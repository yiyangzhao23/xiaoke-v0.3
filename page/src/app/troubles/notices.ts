// Something went wrong: it is shown, and said aloud where the player may not be
// looking at the page; its button does something about it. The words are in
// page/src/texts/notices.ts, what each button does in the part it concerns.
import {
  type GuideId,
  type NoticeId,
  guides,
  notices,
} from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses } from "../tables.ts";

/** The notice. There is never more than one. */
export type Notices = Readonly<{
  show(id: NoticeId): void;
  settle(): void; // it is over
  fix(id: NoticeId): void; // what its button does
  presses: Presses<"fix" | "dismiss">;
}>;

const isGuide = (id: NoticeId): id is GuideId => id in guides;
const onlyToRead = () => {};

/** Makes this part of the app. */
export function createNotices(app: App): Notices {
  // The others have a guide.
  const fixes = (): Fixes<Exclude<NoticeId, GuideId>> => ({
    ...app.settings.fixes,
    ...app.key.fixes,
    ...app.her.fixes,
    ...app.arrival.fixes,
    ...app.words.fixes,
    ...app.voice.fixes,
    ...app.microphone.fixes,
    ...app.game.fixes,
    ...app.camera.fixes,
    unheard: onlyToRead,
    earNone: onlyToRead,
    notSaved: onlyToRead,
  });
  const settle = () => app.change({ notice: undefined });

  function show(id: NoticeId) {
    const { blind, aloud } = notices[id];
    if (blind && app.view.playing === "watching") {
      if (id !== "black") app.talk.watch(undefined);
      app.change({ playing: "held" });
    }
    app.offers.drop();
    app.change({
      notice: id,
      offer: undefined,
      confirm: undefined,
      permit: undefined,
      acting: undefined,
    });
    if (aloud) app.talk.say(id);
  }
  function fix(id: NoticeId) {
    if (isGuide(id)) return app.change({ notice: undefined, guide: id });
    settle();
    fixes()[id]();
  }

  return {
    show,
    settle,
    fix,
    presses: {
      fix() {
        if (app.view.notice) fix(app.view.notice);
      },
      dismiss() {
        const { notice } = app.view;
        app.voice.putAway();
        if (notice && notices[notice].blind && app.game.shared())
          return app.change({ notice: undefined, playing: "paused" });
        settle();
      },
    },
  };
}
