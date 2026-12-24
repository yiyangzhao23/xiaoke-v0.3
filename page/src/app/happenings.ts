// What happens in the talk, and which part of the app it goes to. createTalk
// (page/src/talk) calls these; each is explained there.
import type { createTalk } from "../talk/index.ts";
import type { App } from "./app.ts";

type Events = Parameters<typeof createTalk>[0];

/** The app's answer to everything that the talk tells. */
export const happenings = (app: App): Events => ({
  // the program
  open: app.connection.open,
  // what is said
  state: app.words.state,
  heard: app.words.heard,
  saying: (said) => app.change({ said }),
  ended: app.words.ended,
  again: app.words.again,
  record: (recording) => app.change({ recording }),
  voice: app.voice.changed,
  // what she offers
  hint: app.offers.hint,
  browse: app.offers.browse,
  // the microphone
  micLost: app.microphone.lost,
  missed: app.microphone.missed,
  microphone: app.microphone.uses,
  microphones: (microphones) => app.change({ microphones }),
  loud: (rms) => app.ui.loud(rms),
  // what she sees; she speaks up by herself only while she watches
  sight: app.game.sight,
  quiet: () => app.view.playing === "watching" && !app.ui.typing(),
  fresh: (of, part, small) =>
    of === "camera" ? app.camera.fresh(part, small) : app.game.fresh(part),
  // what she does
  act: app.hands.act,
  held: (held) => app.change({ held }),
  waits: (waits) => app.change({ waits }),
  book: app.learning.book,
  // what it costs, and what the account may not use
  near: () => app.notices.show("nearCap"),
  capped: () => void app.settings.capped(),
  refused: (model) => app.key.refused(model, "modelRefused"),
});
