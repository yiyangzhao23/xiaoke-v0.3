// What she has in her hands, and what a hand does for that. She gets a thing out from
// behind her back, and puts it away there. To draw is made of that: her left hand has
// the board, with its front to her, and the point of the pen in her right one goes
// along the strokes; when they are done she puts the pen away, turns the board round
// and holds it with both hands. The board is in board.ts, the drawing in drawing.ts,
// and how any other thing lies in a hand, in in-hand.ts.
import {
  add,
  ease,
  mul,
  size,
  sub,
  times,
  turned,
  type Vec,
} from "../../maths/index.ts";
import { other, type Eyes, type Hand, type Side } from "../../score/index.ts";
import { even, type Cue } from "../../timing/index.ts";
import type { Shape } from "../../figure/index.ts";
import { belonging, type Held } from "../../items/index.ts";
import { sides, type Arms } from "../arm/index.ts";
import type { Parts } from "../hand/index.ts";
import { createBoard, onPage, type Board } from "./board.ts";
import { createDrawing, type Drawing, type Drawn } from "./drawing.ts";
import { gripOf, inHand, type At } from "./in-hand.ts";
import {
  createPoses,
  grip,
  high,
  marker,
  nib,
  pen as marks,
  wide,
  writing,
  type Poses,
} from "./poses.ts";

type Things = Partial<Record<Side, string>>;
// What she has in her hands, for the line about herself.
export type Mine = Things & {
  board?: { draws: boolean; both: boolean; seen: boolean };
};
export type Holding = Pick<Drawing, "draws" | "shown"> &
  Pick<Poses, "beside"> & {
    // What she is to have from now on: a drawing, or a thing in each hand.
    take: (
      t: number,
      dt: number,
      next: Cue<Drawn> | undefined,
      keep: Things,
      arm: Arms,
    ) => void;
    // What a hand does: it fetches what it is to have, does what is asked of it, or
    // what the things in her hands need. Theirs is whether the other hand is asked
    // for something.
    cueOf: (
      side: Side,
      asked: Cue<Hand> | undefined,
      theirs: boolean,
    ) => Cue<Hand> | undefined;
    // After her hands have moved: what is in them goes along. In her own space.
    carried: (t: number, dt: number, arm: Arms) => Held[];
    // Whether a hand does that for her drawing; or by herself, for any of the things
    // she has.
    has: (cue?: Cue<Hand>) => boolean;
    own: (cue?: Cue<Hand>) => boolean;
    // How a hand is with what it has in it: its fingers, and, if nothing is said
    // about that, so that the thing stands upright.
    with: (side: Side, hand: Hand) => Hand;
    // For the hand that writes: which part of it, where, and how it is turned.
    writes: (side: Side) => { part: Vec; point: Vec; tips: Vec; palm: Vec };
    eyes: () => Cue<Eyes> | undefined; // where she looks while she draws
    pen: () => Vec | undefined; // the point of it, while she draws
    // Whether somebody there can see what she draws. Said once for each drawing.
    peeps: (viewer: Vec) => boolean;
    // For her own mind: what each hand has, by name, and what is with the board.
    mine: (viewer: Vec) => Mine;
    board: () => { middle: Vec; half: number } | undefined;
    // How far what she holds up has to be above what covers her, in metres.
    lowest: number;
    // She has fallen: nothing is in her hands any more.
    drop: () => void;
  };

// The things in her hands; parts say where in a hand they lie.
export function createHolding(her: Shape, parts: Parts): Holding {
  const poses = createPoses(her);
  const drawing = createDrawing(poses);
  const board: Board = createBoard(her, parts, poses, drawing);
  const has: Things = {};
  const fetches: Partial<Record<Side, Cue<Hand>>> = {};
  let keeps: Things = {}; // what she is to have
  let holder: Side = "left"; // whose hand has the board
  let now = 0;
  let noticed = false;

  const wants = (side: Side): string | undefined =>
    !drawing.on()
      ? keeps[side]
      : side === holder
        ? "board"
        : drawing.shown()
          ? keeps[side]
          : "marker";

  // A hand does what it has the board for.
  function forBoard(side: Side, theirs: boolean) {
    const it = wants(side);
    const that = wants(other[side]);
    if (it === "marker") return drawing.cue("writes");
    if (it && it !== "board") return undefined;
    if (!drawing.shown()) return it ? drawing.cue("props") : undefined;
    if (!theirs && that === (it ? undefined : "board"))
      return drawing.cue("shows");
    return it ? drawing.cue("aside") : undefined;
  }
  // Where a thing is that a hand has by its grip.
  function carriedBy(side: Side, id: string, arm: Arms): Held | undefined {
    const g = gripOf(side, id);
    if (!g) return undefined;
    const thing = belonging(id);
    const a = arm[side];
    const own = inHand(parts, side, g, thing.size[0]);
    const turn = mul(a.palm, own.turn);
    const at = add(a.was[0].wrist, turned(a.palm, own.at));
    const where = board.where();
    if (!where || !drawing.is(a.cue, "writes")) return { id, at, turn };
    // The ink is where its point is, to a hair.
    const ink = add(at, turned(turn, nib));
    const off = sub(onPage(where, drawing.at()), ink);
    const much = 1 - ease((size(off) - 0.03) / 0.03);
    return { id, at: add(at, times(off, much)), turn };
  }

  return {
    take(t, dt, next, keep, arm) {
      now = t;
      keeps = keep;
      if (drawing.take(next)) {
        // The board stays where it is, and she draws with her right hand.
        if (has.right === "board") [has.right, has.left] = [undefined, "board"];
        holder = "left";
        noticed = false;
        board.begins(t, has.left === "board");
      }
      // What a hand was to fetch it has when it is behind her.
      for (const side of sides) {
        const a = arm[side];
        if (!fetches[side] || a.cue !== fetches[side]) continue;
        if (a.path.arrived(t) < 0.9) continue;
        if (has[side] === "board") board.gone();
        has[side] = wants(side);
        if (has[side] === "board") board.fetched();
      }
      drawing.step(t, dt, arm.right);
    },
    cueOf(side, asked, theirs) {
      const that = other[side];
      // The board is in both hands: the other one keeps it.
      if (asked && drawing.shown() && side === holder && !theirs)
        if (!wants(that) && has[side] === "board" && !has[that]) {
          [has[that], has[side]] = ["board", undefined];
          holder = that;
        }
      const it = wants(side);
      if (it !== has[side])
        return (fetches[side] ??= {
          ...{ id: -1, value: poses.behind, from: now, until: Infinity },
          feel: { ...even, speed: 1.35 },
        });
      // Hands that are to meet go there together.
      if (asked?.value.at?.on === "hand" && wants(that) !== has[that])
        return fetches[side];
      fetches[side] = undefined;
      if (asked && it !== "board") return asked;
      return drawing.on() ? forBoard(side, theirs) : undefined;
    },
    carried(t, dt, arm) {
      const all: Held[] = [];
      if (sides.some((side) => has[side] === "board")) {
        const puts = arm[holder].cue === fetches[holder];
        const where: At = board.frame(t, dt, arm, { holder, puts });
        all.push({ id: "board", ...where, page: drawing.page() });
      } else board.gone();
      for (const side of sides) {
        const id = has[side];
        const held = id && carriedBy(side, id, arm);
        if (held) all.push(held);
      }
      return all;
    },
    has: (cue) => drawing.is(cue),
    own: (cue) =>
      drawing.is(cue) || (!!cue && Object.values(fetches).includes(cue)),
    with(side, hand) {
      const g = gripOf(side, has[side]);
      if (!g)
        return has[side] === "board"
          ? { ...hand, fingers: grip.fingers }
          : hand;
      const free = hand.at && (hand.at.free || hand.at.on === "arm");
      const said = hand.palm || hand.tips || hand.at?.loose || !free;
      const own = ([x, y, z]: Vec): Vec => [side === "left" ? -x : x, y, -z];
      return {
        ...hand,
        fingers: g.fingers,
        ...(said ? {} : { palm: own(g.palm), tips: own(g.tips) }),
      };
    },
    writes(side) {
      const g = gripOf(side, has[side]) ?? marks;
      const own = inHand(parts, side, g, marker.size[0]);
      const on = board.paper();
      const turn = mul(on.turn, writing);
      return {
        part: add(own.at, turned(own.turn, nib)),
        point: onPage(on, drawing.at()),
        tips: turned(turn, g.tips),
        palm: turned(turn, g.palm),
      };
    },
    eyes: () =>
      drawing.draws() && has.right === "marker" ? drawing.eyes() : undefined,
    pen() {
      const where = board.where();
      return drawing.draws() && where ? onPage(where, drawing.at()) : undefined;
    },
    peeps(viewer) {
      if (!drawing.draws() || noticed || board.there() < 0.9) return false;
      return (noticed = board.sees(viewer));
    },
    mine(viewer) {
      const name = (side: Side) => {
        const id = has[side];
        return id && belonging(id).name;
      };
      const seen = board.where() && {
        ...{ draws: drawing.draws(), both: board.both() },
        seen: board.sees(viewer),
      };
      return { left: name("left"), right: name("right"), board: seen };
    },
    board() {
      const where = board.where();
      return where && { middle: onPage(where, [0, 0, 0]), half: high / 2 };
    },
    ...{ draws: drawing.draws, shown: drawing.shown },
    ...{ beside: poses.beside, lowest: 0.5 * wide },
    drop() {
      for (const side of sides) has[side] = fetches[side] = undefined;
      board.gone();
    },
  };
}
