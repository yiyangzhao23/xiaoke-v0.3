// The guides through the settings of the browser and the system: opening those,
// and trying again when the player is done. The steps are in
// page/src/texts/guides.ts.
import { type SystemPage, openSystem } from "../../program/index.ts";
import type { GuideId } from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Presses } from "../tables.ts";

/** The guides. */
export type Guides = Readonly<{
  presses: Presses<"open-system" | "guide-done">;
}>;

const pages: Readonly<Record<GuideId, SystemPage>> = {
  micBlocked: "mic",
  cameraRefused: "camera",
  shareBlocked: "screen",
  actBlocked: "mouse",
};

/** Makes this part of the app. */
export function createGuides(app: App): Guides {
  const tryAgain: Readonly<Record<GuideId, () => void>> = {
    micBlocked: () => void app.microphone.open(),
    cameraRefused: () => void app.camera.turn(),
    shareBlocked: () => void app.game.share(),
    actBlocked: () => app.hands.askAgain(),
  };
  return {
    presses: {
      "open-system"() {
        const { guide } = app.view;
        if (guide) void openSystem(pages[guide]);
      },
      "guide-done"() {
        const { guide } = app.view;
        app.change({ guide: undefined });
        if (guide) tryAgain[guide]();
      },
    },
  };
}
