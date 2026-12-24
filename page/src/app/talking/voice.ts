// Her voice: another one, a try, and what is shown while it does not come. Then
// her words are read. The player is told why until they put it away, and then
// not again for the same reason.
import { putVoice, unanswered } from "../../program/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses, Sets } from "../tables.ts";

/** Her voice. */
export type Voice = Readonly<{
  // It comes, or this keeps it away.
  changed(lost?: { kind: string; model: string }): void;
  putAway(): void; // the player has read why
  presses: Presses<"try-voice">;
  sets: Sets<"voice">;
  fixes: Fixes<"noVoice" | "voiceRefused">;
}>;

/** Makes this part of the app. */
export function createVoice(app: App): Voice {
  let lost: { why: string; away?: boolean } | undefined;
  const saysSo = () =>
    app.view.notice === "noVoice" || app.view.notice === "voiceRefused";
  // The player asks for it: if it does not come, they are told again.
  function tryIt() {
    lost = undefined;
    void app.talk.audio();
    app.talk.say("voice");
  }

  return {
    changed(by) {
      if (!by) {
        lost = undefined;
        if (saysSo()) app.notices.settle();
        return;
      }
      const notice = by.kind === "model" ? "voiceRefused" : "noVoice";
      const why = `${notice} ${by.model}`;
      if (lost?.why !== why) lost = { why };
      if (!lost.away && (!app.view.notice || saysSo())) app.change({ notice });
    },
    putAway() {
      if (lost && saysSo()) lost.away = true;
    },
    presses: { "try-voice": tryIt },
    sets: {
      voice: (name) =>
        void putVoice(name).then(async (got) => {
          if (unanswered(got)) return;
          await app.settings.read();
          if (got.ok) tryIt();
        }),
    },
    fixes: {
      noVoice() {
        app.game.look();
        tryIt();
      },
      voiceRefused: () => app.pressing.press("settings"),
    },
  };
}
