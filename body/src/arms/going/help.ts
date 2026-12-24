// What the rest of her does so that a hand gets where it should: as little as it takes
// of bending, giving in the knees and lifting a foot. How her trunk does it is in
// ../../posture/.
import { back, mul, size, slerp, still, sub } from "../../maths/index.ts";
import { other, type Place, type Side } from "../../score/index.ts";
import { helps, type Help, type Posture } from "../../posture/index.ts";
import type { Shape } from "../../figure/index.ts";
import { onArm, type Arms, type Places } from "../arm/index.ts";

export type Helps = {
  // Both hands may need her help: the one that needs more has it. In the order of
  // the names in helps.
  needed: () => number[];
  // Works it out for one hand. She is left standing as she will then, for the arm to
  // be planned. Gives how much it took, and whether she moves at all.
  bring: (side: Side, t: number) => { much: number; moves: boolean };
};

// The help for her hands; none while she lies.
export function createHelps(
  her: Shape,
  arm: Arms,
  posture: Posture,
  { pointOf, shoulderOf }: Places,
  lies: () => boolean,
): Helps {
  const { figure, upper, fore, body, grow } = her;
  const needed = () =>
    helps.map((_, i) => {
      const [l, r] = [arm.left.help[i], arm.right.help[i]];
      return Math.abs(l) > Math.abs(r) ? l : r;
    });
  // Which way she goes for a hand that is to get to a limb or to the floor. Set is
  // how she is asked to hold herself.
  function wayTo(
    side: Side,
    place: Place,
    set: (name: string) => number,
  ): Help {
    const s = side === "left" ? 1 : -1;
    const bone = place.bone ?? "";
    const theirs = arm[other[side]].cue?.value.at;
    const its = bone.startsWith("left") ? 1 : -1;
    if (place.on === "floor") {
      const seated = !!posture.asked()?.rests?.seat;
      const both = theirs?.on === "floor";
      return {
        // To one side for one hand, and forward for both.
        lean: seated && !both ? 8 : 30,
        side: both ? 0 : 26 * s,
        bow: seated ? 0 : both ? 75 : 45,
        rise: seated || both ? 0 : Math.min(0, -1.4 - set("rise")),
      };
    }
    // Her legs, and what hangs as low.
    const down =
      /Leg|Foot/.test(bone) ||
      (!onArm(bone) &&
        pointOf(side, place, place.at)[1] < shoulderOf(side)[1] - upper - fore);
    if (!down) return { turn: 16 * -s, side: 6 * its };
    // Already low, or with both hands down, she keeps her feet on the ground.
    if (set("rise") < -1.2 || /LowerLeg|Foot/.test(theirs?.bone ?? ""))
      return { lean: 50, rise: -2.9 - set("rise"), side: 5 * s };
    if (/Foot/.test(bone))
      return { lean: 58, rise: -1.5, lift: its * (1 - Math.abs(set("lift"))) };
    return { lean: 56, rise: -1.7, side: 8 * s };
  }
  return {
    needed,
    bring(side, t) {
      const a = arm[side];
      const place = a.cue && a.hand.at;
      const headQ = mul(back(body.upperChest.q), body.head.q);
      const set = posture.settled(t);
      const stand = () => {
        const [lean, aside, turn, rise, lift, bow] = needed().map(
          (v, i) => set(helps[i]) + v,
        );
        posture.stance({
          ...{ lean, side: aside, turn, out: -set("chest"), rise, lift, bow },
          ...{ hips: set("hips"), bias: 0, high: her.deep * rise },
        });
        grow("neck", "upperChest", slerp(still, headQ, 0.42));
        grow("head", "neck", slerp(still, headQ, 0.58));
      };
      if ((place?.on !== "bone" && place?.on !== "floor") || lies()) {
        const moves = posture.moves(t, needed());
        if (moves) stand();
        return { much: 0, moves };
      }
      const way = wayTo(side, place, set);
      const keep = { ...body };
      const most =
        place.on === "floor"
          ? 0.97 * (upper + fore)
          : 0.95 * (upper + fore) + 0.35 * figure.reach;
      let much = 0;
      for (; ; much += 0.1) {
        a.help = helps.map((n) => (way[n] ?? 0) * much);
        stand();
        const miss =
          size(sub(pointOf(side, place, place.at), shoulderOf(side))) - most;
        if (miss <= 0 || much > 0.95) break;
      }
      const moves = posture.moves(t, needed());
      if (!moves) Object.assign(body, keep);
      return { much, moves };
    },
  };
}
