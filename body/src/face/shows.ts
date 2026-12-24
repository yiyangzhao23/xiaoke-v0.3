// What her face shows: it goes from one mixture of shapes to another. Eyes that a
// mixture closes, and a wink, are done by lids.ts.
import { ease, mix } from "../maths/index.ts";
import type { Face } from "../score/index.ts";
import { anew, type Cue, type Life } from "../timing/index.ts";
import type { HerLids } from "./lids.ts";
import type { Mix } from "./types.ts";

export type Shown = {
  // The mixture in a frame. Lifted is which hand is up: a wink is on that side.
  frame: (t: number, cue: Cue<Face> | undefined, lifted: number) => Mix;
  // Whether it is made to be seen.
  signs: () => boolean;
  refresh: () => void;
};

// When nobody asks for anything.
const calm: Face = {
  shapes: { MouthSmile: 0.12 },
  presets: { relaxed: 0.12 },
  lids: 0,
};
// One name for both sides of the face.
const both =
  /^(MouthSmile|MouthFrown|MouthPress|MouthStretch|CheekSquint|BrowDown|BrowOuterUp|EyeWide|EyeSquint|NoseSneer)$/;
function mixOf(face: Face): Mix {
  const shapes = new Map<string, number>();
  for (const [name, v] of Object.entries(face.shapes))
    if (both.test(name)) {
      shapes.set(name + "Left", v);
      shapes.set(name + "Right", v);
    } else shapes.set(name, v);
  return { shapes, presets: new Map(Object.entries(face.presets)) };
}
// So far from one to the other, 0 to 1.
const blend = (a: Map<string, number>, b: Map<string, number>, k: number) =>
  new Map(
    [...new Set([...a.keys(), ...b.keys()])]
      .map((n) => [n, mix(a.get(n) ?? 0, b.get(n) ?? 0, k)] as [string, number])
      .filter(([, v]) => v > 0.002 || k < 1),
  );

// What one face shows, nothing before its first frame.
export function createShown(life: Life, lids: HerLids): Shown {
  let faceCue: Cue<Face> | undefined;
  let faceNow: Mix = { shapes: new Map(), presets: new Map() };
  let faceFrom = faceNow;
  let faceTo: Face = { shapes: {}, presets: {}, lids: 0 };
  let faceLeft = 0;
  let faceTime = 0.3;

  function winks(t: number, cue: Cue<Face>, lifted: number) {
    const own = cue.value.wink;
    if (!own) return;
    const side =
      own !== "either"
        ? own
        : lifted > 0
          ? "left"
          : lifted < 0
            ? "right"
            : "left";
    const from = t + 0.32 / cue.feel.speed;
    lids.wink(
      side,
      from,
      Math.min(cue.until - 0.3, from + 0.95 / cue.feel.speed),
    );
  }
  return {
    frame(t, cue, lifted) {
      if (cue !== faceCue || !faceLeft) {
        faceCue = cue;
        faceFrom = faceNow;
        faceTo = cue?.value ?? life.mood.face ?? calm;
        faceLeft = t || 1e-6;
        faceTime = cue ? 0.24 / Math.sqrt(cue.feel.speed) : 0.55;
        lids.lower(faceTo.lids, t, faceTime * 0.8);
        if (cue) winks(t, cue, lifted);
      }
      const k = ease((t - faceLeft) / faceTime);
      const to = mixOf(faceTo);
      return (faceNow = {
        shapes: blend(faceFrom.shapes, to.shapes, k),
        presets: blend(faceFrom.presets, to.presets, k),
      });
    },
    signs: () => !!faceCue?.value?.sign,
    refresh: () => void (faceCue ??= anew),
  };
}
