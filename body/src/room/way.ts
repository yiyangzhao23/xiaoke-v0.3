// The way through the room: to a thing by its name, or to a point, round what
// stands in between; where she stops there, and which way she faces. It is
// worked out from the room as it is at that moment and remembers nothing.
// The floor and what is in the way on it are in walk.ts.
import {
  away,
  beside,
  holder,
  thingOf,
  type Room,
  type Thing,
} from "./room.ts";
import {
  ahead,
  around,
  by,
  faceTo,
  far,
  floorOf,
  own,
  placed,
  type Floor,
  type Point,
} from "./walk.ts";

export type Way = {
  through: Point[]; // the corners on it
  at: Point; // where she stops
  face: number;
};
// Or why there is none, in a word for her.
export type NoWay = { cannot: string };
// Where to: a thing by its name, or its seat; or a point that she then faces,
// from no nearer than off.
export type Goal = { to: string; sit?: boolean } | { to: Point; off?: number };

// Between the middle of her and an edge, in metres: standing before something.
const before = 0.45;
const reach = 0.34; // where she takes something from it
// So much further she would go to stand in front of a thing and not beside it.
const front = 1.2;
// Her legs before a seat, from its edge.
const legs = 0.16;

const blocked: NoWay = { cannot: "过不去" };

// The way from a point to a goal, through the room as it is now.
export function wayTo(room: Room, from: Point, goal: Goal): Way | NoWay {
  const floor = floorOf(room);
  const start = floor.out(from);
  if (!start) return blocked;
  const end = endOf(room, floor, from, start, goal);
  if ("cannot" in end) return end;
  const points = [...(start === from ? [] : [start]), ...end.way];
  return {
    through: points.slice(0, -1),
    at: points.at(-1) ?? from,
    face: end.face,
  };
}
// The way from where she has room to walk, and which way she faces at its end.
type End = { way: Point[]; face: number };
function endOf(
  room: Room,
  floor: Floor,
  from: Point,
  start: Point,
  goal: Goal,
): End | NoWay {
  if (!isToThing(goal)) return toPoint(floor, from, start, goal);
  const thing = thingOf(room, goal.to);
  if (!thing) return { cannot: `这里没有${goal.to}` };
  return goal.sit
    ? toSeat(floor, start, thing)
    : toThing(room, floor, start, thing);
}
type ToThing = Extract<Goal, { to: string }>;
type ToPoint = Exclude<Goal, ToThing>;
const isToThing = (goal: Goal): goal is ToThing => typeof goal.to === "string";

function toPoint(
  floor: Floor,
  from: Point,
  start: Point,
  { to, off = 0 }: ToPoint,
): End | NoWay {
  const long = far(from, to);
  const end = long > off ? floor.out(ahead(to, faceTo(to, from), off)) : start;
  const [found] = end ? floor.shortest(start, [end]) : [];
  if (!found) return blocked;
  const { way } = found;
  const last = way.at(-1) ?? start;
  // At the point itself she faces the way she has come.
  const face =
    far(last, to) > 0.05 ? faceTo(last, to) : faceTo(way.at(-2) ?? from, last);
  return { way, face };
}

// With her back to it, so near that she only has to go down.
function toSeat(floor: Floor, start: Point, thing: Thing): End | NoWay {
  if (!thing.sit) return { cannot: `${thing.name}不能坐` };
  const { at, face: its } = thing.sit;
  const face = thing.face + its;
  const edge = (gap: number) => {
    let p = placed(thing, [at[0], at[2]]);
    while (away(thing, ...p) < gap) p = ahead(p, face, 0.01);
    return p;
  };
  const [found] = floor.shortest(start, [edge(by + 0.02)]);
  return found ? { way: [...found.way, edge(legs)], face } : blocked;
}

// She stands on what lies flat, and at the thing that something lies on.
function toThing(
  room: Room,
  floor: Floor,
  start: Point,
  thing: Thing,
): End | NoWay {
  const middle: Point = [thing.at[0], thing.at[2]];
  const under = holder(room, thing) ?? thing;
  const places = beside(thing)
    ? around({ thing: under, gap: thing.hold ? reach : before }, true)
    : [middle];
  const nearest = Math.min(...places.map((p) => far(p, middle)));
  const cost = (p: Point) => {
    const off = far(p, middle) - nearest;
    if (thing.hold) return 5 * off; // her hand has to get there
    const [a, b] = own(thing, p);
    const facing = b > thing.size[2] / 2 && Math.abs(a) <= thing.size[0] / 2;
    return (facing ? 0 : front) + 3 * off;
  };
  const can = places.filter(floor.free);
  const [best] = floor
    .shortest(start, can)
    .flatMap((found, i) =>
      found ? [{ way: found.way, cost: found.long + cost(can[i]) }] : [],
    )
    .sort((a, b) => a.cost - b.cost);
  if (!best) return blocked;
  const end = best.way.at(-1) ?? start;
  return { way: best.way, face: beside(thing) ? faceTo(end, middle) : 0 };
}
