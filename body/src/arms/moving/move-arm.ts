// One arm in one frame, from the shoulder blade to the fingers: it is written into her
// body and her bones, and into the state of the arm for the next frame.
import {
  about,
  add,
  back,
  clamp,
  degree,
  ease,
  mix,
  mul,
  size,
  sub,
  turned,
  twistOf,
  unit,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import { beat } from "../../timing/index.ts";
import { armTurns, limited, type Arm } from "../arm/index.ts";
import type { Goals, Hers } from "../going/index.ts";
import { fingersAt } from "./fingers.ts";
import { createSolve } from "./solve.ts";

// Moves an arm. Raise is how far her shoulders are up, in metres. Each bone is given
// its turn against the one above it.
export type MoveArm = (
  side: Side,
  t: number,
  dt: number,
  bones: Record<string, Quat>,
  raise: number,
) => void;

// The movement itself: the forearm swings on the elbow, the hand on the
// wrist, one after the other.
function swung(
  side: Side,
  a: Arm,
  t: number,
  palm: Vec,
  { f: fore, bend }: { f: Quat; bend: Quat },
) {
  const s = side === "left" ? 1 : -1;
  const move = a.hand.move;
  if (!move) return { fore, bend };
  const since = t - a.begun - a.travel * 0.72 - (s > 0 ? 0.025 : 0);
  const go = (name: string) =>
    beat(move, name, since, a.feel, a.vary) * mix(1, a.feel.size, 0.9) * degree;
  const side0 = go("side");
  if (side0) fore = mul(about(palm, side0 * s), fore);
  const wristTurn = go("wrist");
  const flap = go("bend");
  const roll = go("twist");
  if (wristTurn) bend = mul(bend, about([0, -1, 0], wristTurn * s));
  if (flap) bend = mul(bend, about([0, 0, 1], -s * flap));
  if (wristTurn || flap) bend = limited(side, bend);
  if (roll) bend = mul(about([s, 0, 0], roll * s), bend);
  return { fore, bend };
}

// How far the hand is rolled against the forearm, and how far it would be.
function rolled(a: Arm, bend: Quat, T: Vec, dt: number) {
  // Half a turn one way is half a turn the other way: it stays on its side.
  const whole = 2 * Math.PI;
  const near = twistOf(bend, T);
  const wanted = near + whole * Math.round((a.roll - near) / whole);
  // Two ways of turning it can be equally near, and then the other one is
  // taken. A forearm turns there, it does not leap.
  const step = dt * 900 * degree;
  return { roll: clamp(wanted, a.roll - step, a.roll + step), wanted };
}

// Moves her arms to their goals.
export function createMoveArm(
  { her, arm, places, life }: Pick<Hers, "her" | "arm" | "places" | "life">,
  goal: Goals,
): MoveArm {
  const { figure, J, fore, body, seat } = her;
  const solve = createSolve(her, arm);

  // The shoulder blade goes along when the arm goes up or forward.
  function raised(side: Side, raise: number) {
    const s = side === "left" ? 1 : -1;
    const rootP = seat("upperChest", J[side + "Shoulder"]);
    const lowShoulder = places.shoulderOf(side);
    const wayNow = unit(sub(arm[side].was[0].elbow, lowShoulder));
    const up = ease((Math.asin(clamp(wayNow[1], -1, 1)) / degree + 35) / 125);
    const ahead = clamp(wayNow[2], -0.3, 1);
    const along = sub(J[side + "UpperArm"], J[side + "Shoulder"]);
    const blade = mul(
      about([0, 0, 1], s * (up * 24 * degree + Math.atan2(raise, size(along)))),
      about([0, 1, 0], -s * ahead * 9 * degree),
    );
    const bladeQ = mul(body.upperChest.q, blade);
    return { shoulder: add(rootP, turned(bladeQ, along)), blade, bladeQ };
  }

  return (side, t, dt, bones, raise) => {
    const a = arm[side];
    const s = side === "left" ? 1 : -1;
    const g = goal(side, t);
    const { shoulder, blade, bladeQ } = raised(side, raise);
    a.root = shoulder;
    const is = solve(side, t, g, shoulder);
    const moved = swung(side, a, t, g.palm, is);
    const foreQ = moved.fore;
    const T: Vec = [s, 0, 0];
    const { roll, wanted } = rolled(a, moved.bend, T, dt);
    a.roll = roll;
    const bend = mul(about(T, roll - wanted), moved.bend);
    // Half of the hand's roll happens along the forearm.
    const foreTurned = mul(foreQ, about(T, roll * 0.55));
    const handQ = mul(foreQ, bend);
    // Where it really is, the movement included, for the next one to leave
    // from.
    const there = add(is.elbow, turned(foreQ, [fore * s, 0, 0]));
    const { f: plainFore } = armTurns(side, shoulder, is.elbow, there);
    a.was = [
      { wrist: there, elbow: is.elbow, bend: mul(back(plainFore), handQ) },
      a.was[0],
    ];
    a.at = add(there, turned(handQ, [0.5 * figure.reach * s, 0, 0]));
    a.palm = handQ;
    a.miss = a.aim
      ? size(sub(add(there, turned(handQ, a.aim.is)), a.aim.belongs))
      : 0;
    bones[side + "Shoulder"] = blade;
    bones[side + "UpperArm"] = mul(back(bladeQ), is.u);
    bones[side + "LowerArm"] = mul(back(is.u), foreTurned);
    bones[side + "Hand"] = mul(back(foreTurned), handQ);
    body[side + "UpperArm"] = { p: shoulder, q: is.u };
    body[side + "LowerArm"] = { p: is.elbow, q: foreTurned };
    body[side + "Hand"] = { p: there, q: handQ };
    Object.assign(bones, fingersAt(side, a, t, dt, life.clock));
  };
}
