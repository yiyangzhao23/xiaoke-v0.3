// The steps of a dance: her feet have a track of their own and come down on its
// beats, and she goes where they take her.
import { clamp, degree } from "../../maths/index.ts";
import { other, type Put, type Side, type Tread } from "../../score/index.ts";
import type { Cue } from "../../timing/index.ts";
import { both } from "./carries.ts";
import { sides, swing, type Plan, type Spot, type Ways } from "./plan.ts";

export type Dance = {
  // Plans all steps of a track that are still to come.
  dance: (cues: Cue<Tread>[], t: number) => void;
  // Where she is to stand from now on, once for every beat.
  centre: (t: number) => { at: Spot; lasts: number } | undefined;
  ends: () => void;
};

const beatOf = (cue: Cue<Tread>) =>
  cue.from + (cue.travel ?? 0.8 * Math.min(0.6, cue.until - cue.from));
const meanOf = (all: Spot[], yaw: number): Spot => [
  ...[0, 1].map((n) => all.reduce((sum, a) => sum + a[n], 0) / all.length),
  yaw,
];

// Steps on the beats of a track, written into the plan.
export function createDance(ways: Ways, plan: Plan): Dance {
  const { stride, long, then, spot, under, within } = ways;
  const { feet, last, drop } = plan;
  let centres: { from: number; at: Spot; lasts: number }[] = [];

  // What one beat has to know of the track it is in.
  type Beat = {
    beat: number;
    before: number; // the beat before it
    size: number;
    yaw: number; // the way she faces then
    centre: Spot; // where she stands before it
    stays: Side[]; // the feet that carry her meanwhile
    free: Record<Side, number>; // from when on a foot carries nothing
  };

  // Up on the beat, and down for the next. Gives when.
  function hop({ beat, before, centre, free }: Beat, next: number) {
    const leave = Math.max(before + 0.02, beat - 0.12);
    const land = Math.min(Math.max(next, leave + 0.2), leave + 0.5);
    for (const s of sides) {
      const key = { leave, land, up: 0, arc: 0, carries: true };
      feet[s].keys.push({ ...key, to: spot(s, centre), falls: true });
      free[s] = land;
    }
    return land;
  }
  // One foot comes down on the beat. Gives where it is.
  function lands(s: Side, put: Put, now: Beat) {
    const { beat, before, size, yaw, centre, stays, free } = now;
    const [c, d] = [Math.cos(yaw * degree), Math.sin(yaw * degree)];
    const home = spot(s, centre);
    const out = put.out * stride * size * (s === "left" ? 1 : -1);
    const ahead = put.ahead * stride * size;
    const wish = [home[0] + out * c + ahead * d, home[1] - out * d + ahead * c];
    const to = spot(s, within(under(s, [...wish, home[2]])));
    const was = last(s);
    const alone = was.carries && !stays.length;
    // As much of the beat as the other foot leaves it; and if none is
    // there to stand on meanwhile, her whole body goes up.
    const time = alone ? 0.42 * (beat - before) : 0.86 * (beat - before);
    const across = Math.min(swing(was.to, to, 0), 0.6 * (beat - before));
    const start = Math.max(free[s], beat - Math.max(0.16, time));
    const leave = Math.min(
      alone ? Math.max(start, beat - Math.max(0.24, across)) : start,
      beat - 0.1,
    );
    const up = put.up * long * size;
    feet[s].keys.push({
      ...{ leave, land: beat, to, up, carries: put.carries },
      // A big step is a high one, too.
      arc: alone || up ? 0 : 0.1 * long * size ** 1.7,
      falls: alone,
    });
    free[s] = beat + both;
    return to;
  }
  // The other foot comes up when this one has her weight, and waits beside
  // it for its turn.
  function waits(
    on: Side,
    { beat, free }: Beat,
    after: Cue<Tread>[],
    until: number,
  ) {
    const s = other[on];
    const turn = after.find((c) => c.value[s] || c.value.air);
    const rests = (turn ? beatOf(turn) : until) - beat;
    // With the same foot again she hops, and this one is up meanwhile.
    const again = after[0] && after[0] !== turn;
    free[s] = beat + both;
    if (!again && rests <= 0.7) return;
    const to = spot(s, under(on, last(on).to));
    const time = clamp(0.6 * (rests - both), 0.14, 0.3);
    const most = Math.max(time, rests - both);
    const land = beat + both + Math.min(most, swing(last(s).to, to, time));
    const key = { leave: beat + both, land, arc: 0, carries: false };
    feet[s].keys.push({ ...key, to, up: 0.09 * long });
    free[s] = land;
  }
  function dance(cues: Cue<Tread>[], t: number) {
    drop(t);
    centres = [];
    const track = cues.filter((c) => beatOf(c) > t + 0.06);
    const free = { left: t, right: t };
    let before = t;
    track.forEach((cue, i) => {
      const beat = beatOf(cue);
      const next = track[i + 1] ? beatOf(track[i + 1]) : cue.until;
      const yaw = then(beat)[2];
      const { value: tread } = cue;
      const down = sides.filter((s) => tread[s]);
      // She stands where her feet are: the one that stays, or both.
      const stays = sides.filter((s) => !tread[s] && last(s).carries);
      const from = (stays.length ? stays : down.length ? down : sides).map(
        (s) => under(s, last(s).to),
      );
      const now = {
        ...{ beat, before, yaw, stays, free },
        ...{ centre: meanOf(from, yaw), size: cue.feel.size },
      };
      if (tread.air) {
        before = hop(now, next);
        return;
      }
      const spots: Spot[] = [];
      const carry: Side[] = [];
      for (const s of sides) {
        const put = tread[s];
        if (!put) continue;
        const to = lands(s, put, now);
        if (!put.carries) continue;
        spots.push(under(s, to));
        carry.push(s);
      }
      if (carry.length === 1)
        waits(carry[0], now, track.slice(i + 1), track[track.length - 1].until);
      if (spots.length)
        centres.push({
          at: down.length > 1 || !stays.length ? meanOf(spots, yaw) : spots[0],
          from: before,
          lasts: beat - before + 0.12,
        });
      before = beat;
    });
  }
  return {
    dance,
    centre(t) {
      const next = centres.findIndex((c) => c.from > t);
      return centres.splice(0, next < 0 ? centres.length : next).at(-1);
    },
    ends: () => void (centres = []),
  };
}
