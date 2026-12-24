// Her board: where it is in her hands, and how it turns, first to her to draw on it and
// then to the viewer. How her hands have it: poses.ts; what is on it: drawing.ts.
import {
  about,
  across,
  add,
  between,
  carry,
  clamp,
  cross,
  degree,
  dot,
  ease,
  mul,
  slerp,
  sub,
  times,
  turned,
  unit,
  type Vec,
} from "../../maths/index.ts";
import { other, type Side } from "../../score/index.ts";
import { Follow } from "../../timing/index.ts";
import type { Shape } from "../../figure/index.ts";
import { sides, type Arm, type Arms } from "../arm/index.ts";
import type { Parts } from "../hand/index.ts";
import type { Drawing } from "./drawing.ts";
import type { At } from "./in-hand.ts";
import { grip, half, page, type Poses } from "./poses.ts";

export type Board = {
  // She is about to draw on it: it turns to her, if she has it already.
  begins: (t: number, hasIt: boolean) => void;
  fetched: () => void; // she has just got it out from behind her
  gone: () => void;
  // One frame, after her hands have moved: where it is then. Puts is whether the
  // hand that has it is on its way to fetch something or to put it away.
  frame: (
    t: number,
    dt: number,
    arm: Arms,
    how: { holder: Side; puts: boolean },
  ) => At;
  where: () => At | undefined;
  // The page to draw on: where it is, or will be when her hand is there with it.
  paper: () => At;
  there: () => number; // how far the board is where she draws, 0 to 1
  both: () => boolean; // whether it is in both hands
  // Whether somebody there can see what is on it.
  sees: (viewer: Vec) => boolean;
};

// A place on the page of a board that is there.
export const onPage = ({ at, turn }: At, [x, y, z]: Vec): Vec =>
  add(at, turned(turn, add(page.at, turned(page.turn, [x, y, z]))));

// What one hand says about the board: the point of its edge, and its axes.
type Edge = { side: Side; point: Vec; x: Vec; up: Vec; much: number };

// The board of her drawings.
export function createBoard(
  { W, middle, seat }: Shape,
  { partOf }: Pick<Parts, "partOf">,
  { props }: Pick<Poses, "props">,
  drawing: Pick<Drawing, "draws" | "shown" | "is">,
): Board {
  let where: At | undefined;
  // How far it is still turned to her.
  const toHer = new Follow([1]);
  let toHerNow = 1;
  let turns = false; // round to the viewer
  // How far it is swung out about the hand that has it, on its way from behind her.
  let out = 1;
  let there = 0;
  const has01 = { left: 0, right: 0 }; // how much each hand has of it

  // The board, when each hand is there, turned so.
  function placed(all: Edge[]): At {
    const whole = all.reduce((sum, { much }) => sum + much, 0);
    const mean = (of: (one: Edge) => Vec) =>
      all.reduce<Vec>(
        (sum, one) => add(sum, times(of(one), one.much / whole)),
        [0, 0, 0],
      );
    const middle = mean(({ side, point, x }) =>
      add(point, times(x, side === "left" ? -half : half)),
    );
    const x = unit(mean((one) => one.x));
    const up = unit(
      across(
        mean((one) => one.up),
        x,
      ),
      [0, 1, 0],
    );
    return {
      at: sub(middle, times(up, grip.at[1])),
      turn: mul(
        carry([1, 0, 0], [0, 1, 0], x, up),
        about([0, 1, 0], 180 * degree * toHerNow),
      ),
    };
  }
  // Where it will be to draw on, while the hand is not there with it.
  function expected(): At {
    const point = seat("upperChest", add(middle, times(props.at.at, W)));
    const up = unit(cross(props.tips, [1, 0, 0]));
    return placed([{ side: "left", point, x: [1, 0, 0], up, much: 1 }]);
  }
  // Where a hand has its edge, if it has it at all.
  function edge(
    dt: number,
    side: Side,
    a: Arm,
    holds: boolean,
    first: boolean,
  ) {
    const s = side === "left" ? 1 : -1;
    has01[side] = holds
      ? has01[side] + (1 - has01[side]) * (1 - Math.exp(-dt / 0.12))
      : has01[side] * Math.exp(-dt / 0.05);
    const q = a.palm;
    const up = turned(q, [0, 0, 1]);
    // About the edge that is in her hand it swings past her front.
    const x = turned(
      about(up, first ? s * 180 * degree * ease(out) : 0),
      times(turned(q, [0, -1, 0]), -s),
    );
    const { wrist } = a.was[0];
    const point = add(wrist, turned(q, partOf(side, "palm", a.hand)));
    return { side, point, x, up, much: has01[side] + 1e-4 };
  }

  return {
    begins(t, hasIt) {
      turns = false;
      toHer.aim([1], t, hasIt ? 0.6 : 0.01);
    },
    fetched: () => void (out = 1),
    gone: () => void (where = undefined),
    frame(t, dt, arm, { holder, puts }) {
      out += ((puts ? 1 : 0) - out) * (1 - Math.exp(-dt / 0.16));
      const free = arm[other[holder]];
      const alone = drawing.is(arm[holder].cue, "aside");
      const both = drawing.is(free.cue, "shows");
      const near = (a: Arm, much: number) => a.path.arrived(t) > much;
      if (drawing.shown() && !turns && (both ? near(free, 0.75) : alone)) {
        turns = true;
        toHer.aim([0], t, 0.75);
      }
      toHerNow = clamp(toHer.at(t)[0], 0, 1);
      where = placed(
        sides.map((side) => {
          const [a, first] = [arm[side], side === holder];
          return edge(dt, side, a, first || (both && near(a, 0.85)), first);
        }),
      );
      const props = drawing.draws() && drawing.is(arm.left.cue, "props");
      there = props ? arm.left.path.arrived(t) * (1 - out) : 0;
      return where;
    },
    where: () => where,
    paper() {
      const then = expected();
      if (!where || there <= 0) return then;
      return {
        at: between(then.at, where.at, there),
        turn: slerp(then.turn, where.turn, there),
      };
    },
    there: () => there,
    both: () => has01.left > 0.5 && has01.right > 0.5,
    sees: (viewer) =>
      !!where &&
      dot(
        unit(sub(viewer, onPage(where, [0, 0, 0]))),
        turned(where.turn, [0, 0, 1]),
      ) > 0.2,
  };
}
