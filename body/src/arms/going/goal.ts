// Where a wrist and a hand should be at this moment, for what the hand is to do: as
// the place wants it, outside her, and no further than an arm gets. Where the place
// is: point.ts. A hand that only hangs: hang.ts.
import {
  across,
  add,
  back,
  carry,
  mul,
  size,
  slerp,
  still,
  sub,
  swing,
  times,
  turned,
  unit,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Hand, Place, Side, Touch } from "../../score/index.ts";
import type { Life } from "../../timing/index.ts";
import type { Shape } from "../../figure/index.ts";
import type { Framing } from "../../view/index.ts";
import {
  beside,
  clear,
  createFacing,
  createStretch,
  touches,
  type Arms,
  type Moment,
  type Places,
} from "../arm/index.ts";
import type { Parts } from "../hand/index.ts";
import type { Holding } from "../holding/index.ts";
import { createHangs } from "./hang.ts";
import { createPoint, onHead } from "./point.ts";

export type Goal = {
  wrist: Vec;
  palm: Vec; // the way her palm looks
  hand?: Quat; // nothing for one that hangs
  lies?: { much: number; hand: Quat }; // how much a hanging one lies on her skirt
};
// The same for this moment, or while an arm is planned, for when it is there.
export type Goals = (side: Side, t: number, planning?: boolean) => Goal;

// What all that has to do with a hand on its way goes by.
export type Hers = {
  her: Shape;
  life: Life;
  framing: Framing;
  arm: Arms;
  parts: Parts;
  places: Places;
  holding: Holding;
  moment: Moment;
};

// The goals of her hands. Besides, each arm is told which part of the hand touches
// what, and how far it stays short of it.
export function createGoals(hers: Hers): Goals {
  const { her, arm, parts, places, holding, moment } = hers;
  const { upper, fore, body } = her;
  const { folded } = createStretch(her);
  const orientation = createFacing(arm, places);
  const hangs = createHangs(hers);
  const pointAt = createPoint(hers);

  // How the hand is turned when its fingers and its palm look there.
  function facing(side: Side, hand: Hand, place: Place, tips: Vec, palm: Vec) {
    const T: Vec = [side === "left" ? 1 : -1, 0, 0];
    let q = carry(T, [0, -1, 0], tips, palm);
    // The ends of thumb and fingers both touch, so both lie where they meet.
    if (place.on === "hand" && touches(hand) === "tip" && places.meeting()) {
      const thumb = turned(q, parts.fingerEnd(side, "Thumb", hand));
      const index = turned(q, parts.fingerEnd(side, "Index", hand));
      const line = unit(sub(index, thumb));
      if ((hand.fingers?.opposed ?? 0) > 0.4)
        q = mul(swing(line, unit(across(line, [1, 0, 0]))), q);
    }
    if (onHead(place)) q = mul(slerp(still, body.head.q, 0.8), q);
    return mul(arm[side].give, q);
  }

  // Brings the part of the hand to the point: the wrist outside her, and as near and
  // as far as an elbow lets it.
  function fit(
    side: Side,
    shoulder: Vec,
    to: { point: Vec; part: Vec; asked: Quat; touch?: Touch; most: number },
    planning: boolean,
  ) {
    const a = arm[side];
    const s = side === "left" ? 1 : -1;
    const { point, part, asked, touch, most } = to;
    let q = asked;
    let stretched = false;
    const allowed = (at: Vec): Vec => {
      const w = clear(her, side, at, q, a.hand, touch);
      const near = folded - size(sub(w, shoulder));
      if (near > 0)
        return add(w, times(unit([0.5 * s, 0.1, 0.85]), near * 1.15));
      const from = sub(w, shoulder);
      stretched = size(from) > most;
      return stretched ? add(shoulder, times(from, most / size(from))) : w;
    };
    let wrist = allowed(sub(point, turned(q, part)));
    // When the wrist has to be elsewhere, the hand turns so that it still
    // touches.
    const off = () => size(sub(add(wrist, turned(q, part)), point));
    for (let i = 0, miss = off(); i < 10 && touch && miss > 0.002; i++) {
      const was = { q, wrist, miss };
      q = mul(swing(unit(turned(q, part)), unit(sub(point, wrist))), q);
      wrist = allowed(sub(point, turned(q, part)));
      miss = off();
      if (miss < 0.9 * was.miss) continue;
      ({ q, wrist } = was);
      break;
    }
    // It turns there gently, also when what is in the way moves.
    const turnBy = mul(q, back(asked));
    a.turn = planning
      ? turnBy
      : slerp(a.turn, turnBy, 1 - Math.exp(-10 * moment.frameTime));
    q = mul(a.turn, asked);
    wrist = allowed(sub(point, turned(q, part)));
    a.aim = { is: part, belongs: point };
    a.part = touch ? a.aim : undefined;
    a.short = stretched ? off() : 0;
    return { wrist, hand: q };
  }

  return (side, t, planning = false) => {
    places.at(t, planning);
    const a = arm[side];
    const { hand } = a;
    const place = hand.at ?? beside;
    const shoulder = places.shoulderOf(side);
    if (place.loose) {
      a.part = a.aim = a.goal = undefined; // it touches nothing
      return hangs(side, place, shoulder, planning);
    }
    const pen = place.on === "page" ? holding.writes(side) : undefined;
    const [tips, palm] = pen ? [pen.tips, pen.palm] : orientation(side, hand);
    const asked = facing(side, hand, place, tips, palm);
    const touch = touches(hand);
    const part = pen?.part ?? parts.partOf(side, touch, hand);
    const point = pointAt(side, t, place, {
      ...{ shoulder, asked, part, palm, pen: pen?.point },
    });
    const most = (upper + fore) * (place.on === "arm" ? 1.25 : 0.985);
    const to = { point, part, asked, touch, most };
    return { ...fit(side, shoulder, to, planning), palm };
  };
}
