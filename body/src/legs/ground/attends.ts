// How she attends to the viewer: her head stays with whoever she talks with, and
// after a while, or to show something, all of her turns there. When a line has turned
// her away she stays that way.
import { degree, ease, sub, type Vec } from "../../maths/index.ts";
import type { Go } from "../../score/index.ts";
import type { Life } from "../../timing/index.ts";
import type { View } from "../../view/index.ts";
import type { Place } from "./place.ts";
import type { Walks } from "./walk.ts";

export type Attends = {
  // The viewer she looks at goes round her: her eyes go along, then her head, and
  // when that has been too far for a while, all of her. On is whether she looks.
  regards: (t: number, on: boolean) => void;
  // She shows something then, with her face to the viewer.
  show: (t: number) => void;
  // She is to be seen from a side of hers, so she does not turn after the viewer.
  stays: () => void;
  goes: (go: Go) => void; // a line has just sent her somewhere
  frame: (t: number) => void; // turns her when it is time
  head: (dt: number) => void; // and her head
  // Where the viewer is, for her head, in degrees.
  facing: () => { turn: number; up: number };
  // How much she heeds a viewer who is that far round, in degrees.
  heeds: (to: number) => number;
  ends: () => void;
};

const heeds = (to: number) => 1 - ease((Math.abs(to) - 75) / 75);

// How she attends to the viewer, seen from her eyes.
export function createAttends(
  eyes: Vec,
  { feelOf }: Life,
  view: View,
  { post, own }: Place,
  { toViewer, walk }: Walks,
): Attends {
  let away = false; // a line has turned her from the viewer, so she stays
  let since = Infinity; // when the viewer she looks at came to stand so far round
  let shown = Infinity; // when she is to face the viewer, to show something
  const facing = { turn: 0, up: 0 };
  return {
    regards(t, on) {
      const far = Math.abs(toViewer()) > 55;
      if (!on || away || !far) return void (since = Infinity);
      since = Math.min(since, t);
      if (t - since < 1.2) return;
      since = Infinity;
      shown = t;
    },
    show: (t) => void (shown = t),
    stays: () => void (away = true),
    goes(go) {
      if (!go.own && (go.turn || go.face !== undefined))
        away = Math.abs(toViewer()) > 40;
      shown = Infinity;
    },
    frame(t) {
      if (t < shown) return;
      shown = Infinity;
      away = false;
      const by = toViewer();
      if (Math.abs(by) > 40)
        walk(t, { ...post, yaw: post.yaw + by }, feelOf(), view.near());
    },
    // It keeps to the viewer as long as it can, and is there first when she
    // comes round again.
    head(dt) {
      const v = sub(own(view.viewer()), eyes);
      const to = Math.atan2(v[0], v[2]) / degree;
      const soon = 1 - Math.exp(-dt / 0.07);
      facing.turn += (0.72 * to * heeds(to) - facing.turn) * soon;
      facing.up += (0.55 * view.pitch() * heeds(to) - facing.up) * soon;
    },
    facing: () => facing,
    heeds,
    ends: () => void (shown = Infinity),
  };
}
