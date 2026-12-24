// What holds until it changes, and is told again on every new connection: what she
// has on her, the room she is in, how she stands, how much she talks, what is
// shared with her, and whether the developer's panel is open.
import type { News } from "../avatar/index.ts";
import type { FromPage, Panel } from "../program/index.ts";

export type Standing = {
  /** Tells all of it to a new connection. */
  again(): void;
  /** What her body says about itself, for her mind. */
  told(news: News): void;
  /** How much she talks by herself. */
  level(v: string): void;
  /** The label of the window she looks at, or none. */
  watch(label: string | undefined): void;
  watching(): boolean;
  /** The player's camera is on. */
  camera(on: boolean): void;
  /** The program's events for the developer's panel, until what it gives is called. */
  debug(take: (told: Panel) => void): () => void;
  /** Some of those events have come. */
  events(m: Panel): void;
};

/** send tells the program; without a connection that is lost, and told again later. */
export function createStanding(send: (m: FromPage) => void): Standing {
  const self = { figure: "", room: "", now: "" };
  let level = "normal";
  let watched: string | undefined;
  let filmed = false;
  // The panel, if it is open, and the newest event it has.
  let panel: { last: number; take: (told: Panel) => void } | undefined;

  return {
    again() {
      send({ type: "level", level });
      if (self.figure) send({ type: "figure", text: self.figure });
      if (self.room) send({ type: "room", text: self.room });
      if (self.now) send({ type: "pose", now: self.now });
      if (watched !== undefined)
        send({ type: "watch", open: true, label: watched });
      if (filmed) send({ type: "camera", open: true, new: false });
      if (panel) send({ type: "debug", open: true, after: panel.last });
    },
    told({ figure, room, now, cannot, noticed }) {
      if (figure !== undefined)
        send({ type: "figure", text: (self.figure = figure) });
      if (room !== undefined) send({ type: "room", text: (self.room = room) });
      if (now) self.now = now;
      if (now || cannot || noticed)
        send({ type: "pose", now, cannot, noticed });
    },
    level: (v) => send({ type: "level", level: (level = v) }),
    watch(label) {
      if (label === watched) return;
      watched = label;
      send({ type: "watch", open: label !== undefined, label: label ?? "" });
    },
    watching: () => watched !== undefined,
    camera(on) {
      if (on === filmed) return;
      filmed = on;
      send({ type: "camera", open: on, new: on });
    },
    debug(take) {
      panel = { last: -1, take };
      send({ type: "debug", open: true, after: -1 });
      return () => {
        panel = undefined;
        send({ type: "debug", open: false, after: 0 });
      };
    },
    events(m) {
      if (!panel) return;
      panel.last = m.last;
      panel.take(m);
    },
  };
}
