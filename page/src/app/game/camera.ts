// The player's camera: on and off by the player only. How pictures are taken of
// it is in page/src/share.
import { type Watch, watchCamera } from "../../share/index.ts";
import type { NoticeId } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses } from "../tables.ts";

/** The player's camera. */
export type Camera = Readonly<{
  turn(): Promise<void>; // on, or off if it is on
  close(): void;
  // A picture of the player as they are now.
  fresh(part?: number[], small?: boolean): Promise<Uint8Array>;
  presses: Presses<"camera">;
  fixes: Fixes<"cameraNone" | "cameraBusy" | "cameraGone">;
}>;

// Why it did not open, by the browser's names for it.
const refusals: Readonly<Record<string, NoticeId>> = {
  NotAllowedError: "cameraRefused",
  NotFoundError: "cameraNone",
  OverconstrainedError: "cameraNone",
};

/** Makes this part of the app. */
export function createCamera(app: App): Camera {
  let eyes: Watch | undefined;
  let opening = false;

  function close() {
    eyes?.stop();
    eyes = undefined;
    app.talk.camera(false);
    app.change({ camera: undefined });
  }
  async function turn() {
    if (eyes) return close();
    if (opening) return;
    opening = true;
    void app.talk.audio();
    app.change({ notice: undefined });
    try {
      eyes = await watchCamera(() => {
        close();
        app.notices.show("cameraGone");
      });
      app.change({ camera: eyes.stream });
      app.talk.camera(true);
    } catch (e) {
      const why = e instanceof Error ? e.name : "";
      app.notices.show(refusals[why] ?? "cameraBusy");
    } finally {
      opening = false;
    }
  }

  return {
    turn,
    close,
    async fresh(part, small) {
      if (!eyes) throw new Error("no camera");
      return eyes.fresh(part, small);
    },
    presses: { camera: () => void turn() },
    fixes: {
      cameraNone: () => void turn(),
      cameraBusy: () => void turn(),
      cameraGone: () => void turn(),
    },
  };
}
