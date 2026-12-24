// The steps that save her when her weight goes too far, to where it was not planned: one
// foot is there in time, on its way or not yet. With both feet down and apart it comes
// to rest between them, and only then the other one comes beside.
import { other, type Caught } from "../../score/index.ts";
import { apart, type Plan, type Spot, type Ways } from "./plan.ts";

const rests = 0.2; // so long it takes to come to rest
const closes = 0.4; // and the other foot to come

// Where she will stand, and how much lower her hips have to be, and from when until
// when, or her legs are too short for it.
export type Catch = { centre: Spot; low: number; land: number; leave: number };
// Plans both steps and gives where they bring her.
export function caught(
  { long, then, spot, under }: Ways,
  { feet, inAir, last, drop }: Plan,
  t: number,
  how: Caught,
): Catch {
  const { side, foot, left } = how;
  drop(t);
  const land = t + Math.max(0.05, left);
  const to = [...foot, spot(side, then(t))[2]];
  const k = inAir(t, side);
  if (k) Object.assign(k, { to, land, up: 0, carries: true });
  else
    feet[side].keys.push({
      ...{ leave: t, land, to, up: 0, carries: true },
      arc: 0.06 * long,
    });
  const centre = under(side, to);
  // What was in the air besides comes down as well.
  const second = other[side];
  const late = inAir(t, second);
  const beside = spot(second, centre);
  if (late) {
    Object.assign(late, { up: 0, carries: true });
    // It is down in a moment, and has no time to go elsewhere.
    if (late.land - t > 0.12) late.to = beside;
  }
  const leave = Math.max(land + rests, last(second).land + 0.02);
  if (!late)
    feet[second].keys.push({
      ...{ leave, land: leave + closes, to: beside, up: 0 },
      ...{ carries: true, arc: 0.05 * long },
    });
  return { centre, low: lowers(long, how, last(second).to), land, leave };
}
// How much lower her hips are when a leg reaches that far from under them. The
// one that stays behind may lift its heel for it.
function lowers(
  long: number,
  { foot, left, is, goes, from, soon }: Caught,
  stays: Spot,
) {
  const [c, d] = [Math.cosh(left / soon), Math.sinh(left / soon)];
  const comes = is.map(
    (x, i) => from[i] + (x - from[i]) * c + goes[i] * soon * d,
  );
  const short = (at: Spot, more: number) => {
    const far = Math.min(0.6 * long, apart(at, comes));
    return long - Math.sqrt((long + more) ** 2 - far ** 2);
  };
  return Math.max(0.02 * long, short(foot, 0), short(stays, 0.05 * long));
}
