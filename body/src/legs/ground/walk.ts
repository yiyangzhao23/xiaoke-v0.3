// Going somewhere because a line says so: where that is, how long it takes, and
// setting off on foot. Jumping there: jump.ts. The single steps: ../feet/.
import { clamp, degree, mix } from "../../maths/index.ts";
import type { Feel, Go } from "../../score/index.ts";
import type { Cue } from "../../timing/index.ts";
import type { View } from "../../view/index.ts";
import type { Feet } from "../feet/index.ts";
import type { Jumps } from "./jump.ts";
import type { Place, Way } from "./place.ts";

const nearer = 0.2; // how much nearer one step to the viewer is seen

export type Walks = {
  // How far that turns her, in degrees, the shorter way round.
  turnOf: (go: Pick<Go, "turn" | "face">) => number;
  toViewer: () => number; // the same for facing the viewer
  going: (go: Go, feel: Feel) => number; // how long she is on her way
  go: (cue: Cue<Go>, t: number) => void; // off to where a line has her go
  // Off to a place. Near is how near she is seen when she is there; travel is how
  // long it is to take, when it has to be on a beat.
  walk: (t: number, to: Way, feel: Feel, near: number, travel?: number) => void;
};

// Her ways on foot. Sets is told when her feet have somewhere else to go.
export function createWalks(
  place: Place,
  steps: Feet,
  jumps: Jumps,
  view: View,
  sets: () => void,
): Walks {
  const { post, stride, settle, stands, low, heads, aim } = place;
  const turnOf = ({ turn, face }: Pick<Go, "turn" | "face">) => {
    if (face === undefined) return turn;
    const by = view.yaw() + face - post.yaw;
    return by - 360 * Math.round(by / 360);
  };
  // How long a way takes, with a turn on it: small quick steps for turning,
  // and for a long way none that is too wide in the middle of it.
  function walking(way: number, turn: number, feel: Feel) {
    const each = 0.28 / feel.speed ** 0.85;
    const steps = way / stride + Math.abs(turn) / mix(48, 22, low());
    return {
      pace: each,
      lasts: Math.max(steps + 0.9, (1.8 * way) / stride) * each,
    };
  }
  function going(go: Go, f: Feel) {
    const { side, near: closer, to, jump, times: n } = go;
    const turn = turnOf(go);
    const more = to === undefined ? closer * nearer : to - view.near();
    const way = Math.hypot(2 * side, more / nearer) * stride;
    return jump
      ? 0.75 + 0.72 * n * Math.sqrt(jump)
      : walking(way, turn, f).lasts;
  }
  // To her side is hers, nearer is to the viewer, as both stand when it begins.
  function go({ value, feel, travel }: Cue<Go>, t: number) {
    const yaw = post.yaw + turnOf(value);
    const size0 = mix(1, feel.size, 0.7);
    const aside = value.side * size0;
    const closer =
      value.to === undefined
        ? value.near * size0
        : (value.to - view.near()) / nearer;
    const [hers, theirs] = [yaw * degree, view.yaw() * degree];
    const x = Math.cos(hers) * aside + Math.sin(theirs) * closer;
    const z = -Math.sin(hers) * aside + Math.cos(theirs) * closer;
    const to = settle({ x: post.x + x * stride, z: post.z + z * stride, yaw });
    // What brings her nearer is seen from nearer.
    const near =
      view.near() + (x * Math.sin(theirs) + z * Math.cos(theirs)) * nearer;
    if (value.jump) {
      heads(to);
      jumps.jump(t, value, feel, near);
    } else walk(t, to, feel, near, travel);
  }
  function walk(t: number, to: Way, feel: Feel, near: number, travel?: number) {
    heads(to);
    jumps.whenDown(t, (t) => {
      // To a side one foot goes and the other one follows: twice as many steps.
      const [x0, z0, yaw0] = stands();
      const [x, z] = [post.x - x0, post.z - z0];
      const yaw = ((yaw0 + post.yaw) / 2) * degree;
      const ahead = x * Math.sin(yaw) + z * Math.cos(yaw);
      const way = Math.hypot(
        2 * (x * Math.cos(yaw) - z * Math.sin(yaw)),
        ahead < 0 ? 1.25 * ahead : ahead,
      );
      const turn = post.yaw - yaw0;
      if (way < 1e-3 && Math.abs(turn) < 0.1) return;
      const { pace, lasts } = walking(way, turn, feel);
      const long = travel ? Math.max(travel, 0.6 * lasts) : lasts;
      // On a beat a step takes the time there is.
      steps.pace(travel ? clamp(travel, pace, 0.45) : pace);
      aim(post, t, long);
      sets();
      if (near !== view.near()) view.aim(near, t, long);
    });
  }
  return {
    ...{ turnOf, going, go, walk },
    toViewer: () => turnOf({ turn: 0, face: 0 }),
  };
}
