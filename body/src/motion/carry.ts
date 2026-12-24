// What carries her through a line: she stands up before she goes anywhere, goes down
// when she is there, and turns so that she is seen well when she lies or sits. How
// she does each of these is in legs.
import {
  sides,
  type Feel,
  type Go,
  type Pose,
  type Rests,
  type Tread,
} from "../score/index.ts";
import type { Cue } from "../timing/index.ts";
import { onFeet } from "../legs/index.ts";
import { travels, type Asks, type Parts } from "./her/index.ts";

export type Carry = {
  // In every frame, before her pose is taken up: she turns for it, if the line does
  // not say where she faces. Gives whether her side is to the viewer for it.
  turns: (t: number, pose: Cue<Pose> | undefined) => boolean;
  // What she will rest on, if the pose is a new one.
  expects: (pose: Cue<Pose> | undefined) => Rests | undefined;
  // Up again after a fall, she turns to whom she talks with.
  risen: (t: number) => void;
  // Where her feet are to go now. She gets up or down for it.
  goes: (t: number, pose: Cue<Pose> | undefined) => Cue<Go> | undefined;
  // The steps of a dance that her feet are to do.
  dances: (t: number) => Cue<Tread>[];
  // She has fallen: nothing of all this is to be done any more.
  fell: () => void;
};

// What carries one body, which stands to begin with.
export function createCarry({ ground, legs }: Parts, asks: Asks): Carry {
  let asksBody: Cue<Pose> | undefined;
  let asksGo: Cue<Go> | undefined;
  let laysDown: Cue<Pose> | undefined; // the last pose that she was to turn for
  let fallen = false;
  let rests: { on: Rests; feel: Feel } | undefined; // when she is there
  let way: Cue<Go> | undefined; // what her feet do

  // Lying, she is across the picture: on her back and on her front her side is to the
  // viewer, on a side her front. She turns to it as if the line had said so.
  function across({ id, value, feel, from }: Cue<Pose>, t: number) {
    const lies = value.rests?.lies;
    if (!lies) return;
    const flat = lies === "back" || lies === "front";
    const toViewer: Go = {
      turn: 0,
      side: 0,
      near: 0,
      jump: 0,
      times: 1,
      face: 0,
    };
    const turn = flat ? ground.aside() : ground.turnOf(toViewer);
    if (Math.abs(turn) < 5) return;
    if (!legs.lying()) return ground.covers(t, turn);
    // On the floor she sits up for it, as for a turn that is asked for.
    const go = { turn, side: 0, near: 0, jump: 0, times: 1, own: true };
    const until = t + ground.going(go, feel);
    asks.goes.put({ id, value: go, feel, from, until });
  }
  // Whether what she does now sets her feet or knees far apart, and the line does
  // not say where she faces.
  function opening(t: number, pose: Cue<Pose> | undefined) {
    const { apart = 0, rise = 0 } = pose?.value.set ?? {};
    const low = rise < -0.8;
    const wide = asks.treads
      .all(t)
      .find(({ value, feel }) =>
        sides.some((s) => (value[s]?.out ?? 0) * feel.size > 0.4),
      );
    const cue = apart > (low ? 1 : 2.2) ? pose : low ? wide : undefined;
    return !!cue && cue.id !== asks.faced;
  }
  function turns(t: number, pose: Cue<Pose> | undefined) {
    const opens = opening(t, pose);
    if (opens) ground.covers(t);
    if (pose && pose !== laysDown) {
      laysDown = pose;
      if (pose.id !== asks.faced) across(pose, t);
    }
    return opens;
  }

  // On her knees she turns; to go anywhere she stands up first. And she goes
  // down when she is where she was to go.
  function goes(t: number, pose: Cue<Pose> | undefined) {
    const next = asks.goes.now(t);
    if (pose !== asksBody) {
      asksBody = pose;
      if (pose?.value.rests) rests = { on: pose.value.rests, feel: pose.feel };
    }
    if (next !== asksGo) {
      asksGo = next;
      if (next && travels(next.value) && !legs.up())
        legs.rest(t, onFeet, next.feel.speed);
    }
    const about = way !== asksGo; // something new to do
    const round = asksGo && !travels(asksGo.value);
    const light = legs.turning(t, ground.moving(t) || !!(round && about));
    const waits =
      asksGo && (travels(asksGo.value) ? !legs.up() : about && !light);
    if (!waits) way = asksGo;
    ground.down(legs.low());
    if (
      rests &&
      !waits &&
      !(rests.on.lies && !legs.lying() && ground.turns()) &&
      !(asksGo && travels(asksGo.value) && ground.moving(t))
    ) {
      legs.rest(t, rests.on, rests.feel.speed);
      rests = undefined;
    }
    return way;
  }
  // A dance begins when she is on her feet.
  function dances(t: number) {
    asks.treads.now(t);
    const all = asks.treads.all(t);
    if (!all.length || legs.up()) return all;
    if (all[0].from <= t) legs.rest(t, onFeet, all[0].feel.speed);
    return [];
  }

  return {
    ...{ turns, goes, dances },
    expects: (pose) => (pose !== asksBody ? pose?.value.rests : undefined),
    risen(t) {
      if (!fallen || !legs.up() || legs.changing()) return;
      fallen = false;
      ground.show(t);
    },
    fell() {
      asksBody = asksGo = way = rests = undefined;
      fallen = true;
    },
  };
}
