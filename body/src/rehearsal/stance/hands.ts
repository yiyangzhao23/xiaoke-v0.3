// Where her hands are and what they do: at a place of hers, on the way, with
// something in them, or together.
import { add, dot, size, sub, times } from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import { shapeOf, type Shape } from "./fingers.ts";
import { at, nearest, placeWord } from "./places.ts";
import {
  angle,
  her,
  sides,
  type Asked,
  type Stand,
  type Ways,
} from "./stand.ts";

// In metres: a hand that touches is where it was to be within the first of
// these. One that touches nothing stays off a little, so as not to be in her.
const touching = 0.03;
const about = 0.1;
// So far apart are the bones of two hands that lie on each other.
const together = 0.05;

/** The parts of the line about her hands. */
export function describeHands(s: Stand, ways: Ways): string[] {
  const its = (side: Side) => {
    const thing = s.holds?.[side];
    const first = thing ? `拿着${thing}、` : inBrackets(shapeOf(s, side));
    return first + hand(s, side, ways);
  };
  const both = withBoard(s, its) ?? meeting(s);
  if (both) return both;
  const [l, r] = sides.map(its);
  if (l === r) return [`两手${l}`];
  return [`右手${r}`, `左手${l}`];
}
const inBrackets = (shape?: Shape) =>
  shape && !shape.loose ? `（${shape.zh}）` : "";

// ---- both hands ----------------------------------------------------------------

// With the drawing board, whose two hands have one thing to do.
function withBoard(
  { holds = {} }: Stand,
  its: (side: Side) => string,
): string[] | undefined {
  const { board } = holds;
  if (!board) return;
  const seen = `对方${board.seen ? "看得见" : "看不见"}画的是什么`;
  if (board.draws) return [`左手托着画板，正在画，${seen}`];
  if (board.both) return [`双手举着画板给对方看，${seen}`];
  const side = holds.left === "画板" ? "left" : "right";
  const free = side === "left" ? "right" : "left";
  return [`${her[side]}手举着画板，${seen}`, `${her[free]}手${its(free)}`];
}

// Hands that touch each other.
function meeting(s: Stand): string[] | undefined {
  const { palm, fingers, places } = s;
  const points = (side: Side) => [palm[side], ...fingers[side]];
  const meet = points("left").some((a) =>
    points("right").some((b) => size(sub(a, b)) < together),
  );
  if (!meet) return;
  const middle = times(add(palm.left, palm.right), 0.5);
  const place = nearest(
    places.right.concat(places.left).filter((p) => placeWord(p.name)),
    middle,
    0.2,
  );
  const [l, r] = sides.map((side) => shapeOf(s, side, true));
  // A shape that both make together says already that they meet.
  const how = l && l === r && l.both ? l.zh : "两手碰在一起";
  return [`${how}${place ? `、${at(place)}` : ""}`];
}

// ---- one hand ------------------------------------------------------------------

function hand(s: Stand, side: Side, ways: Ways): string {
  const asked = s.asked[side];
  const come = asked?.there ? outcome(asked, s.places[side]) : undefined;
  return come ?? whereabouts(s, side, ways);
}

// What came of what was asked of it, as far as there is a word for that.
function outcome(
  asked: Asked,
  places: Stand["places"][Side],
): string | undefined {
  const { point, miss, beyond } = asked;
  if (!point) return;
  const place =
    asked.place ?? (beyond ? undefined : nearest(places, point, touching));
  if (miss <= (asked.touches ? touching : about)) {
    if (place) return at(place);
    return beyond ? `在另一边的${placeWord(beyond)}` : undefined;
  }
  const word = place
    ? (placeWord(place) ?? place)
    : beyond && `另一边的${placeWord(beyond)}`;
  return `没够到${word ?? "要去的地方"}、还差${Math.round(100 * miss)}厘米`;
}

// Where it is by itself: hanging, at a place, or which way the arm goes.
function whereabouts(s: Stand, side: Side, { front, left }: Ways): string {
  const { joint: j, rest, places, palm } = s;
  const asked = s.asked[side];
  const shoulder = j[side + "UpperArm"];
  const elbow = j[side + "LowerArm"];
  const wrist = j[side + "Hand"];

  const outer = side === "left" ? left : times(left, -1);
  const long =
    size(sub(rest[side + "LowerArm"], rest[side + "UpperArm"])) +
    size(sub(rest[side + "Hand"], rest[side + "LowerArm"]));
  const way = sub(wrist, shoulder);
  const [out, up, ahead] = [
    dot(way, outer) / long,
    way[1] / long,
    dot(way, front) / long,
  ];
  if (up < -0.8 && Math.abs(out) < 0.4 && Math.abs(ahead) < 0.4) return "垂着";
  const place = asked?.straight
    ? undefined
    : (nearest(
        places[side].filter((p) => placeWord(p.name)),
        palm[side],
        about,
      ) ?? nearest(places[side], palm[side], together));
  if (place) return at(place);

  const words = [
    out > 0.35 ? "外" : out < -0.2 ? "里" : "",
    ahead > 0.35 ? "前" : ahead < -0.25 ? "后" : "",
    up > 0.35 ? "上" : up < -0.35 ? "下" : "",
  ].join("");
  const where =
    palm[side][1] > j.head[1] + s.crown
      ? "举过头顶"
      : `伸向${words || "前"}${words.length === 1 && /[外里]/.test(words) ? "侧" : "方"}`;
  const bend = angle(sub(elbow, shoulder), sub(wrist, elbow));
  // In steps, so that breathing does not change the line.
  const arm = bend < 10 ? "手臂伸直" : `手肘弯${10 * Math.round(bend / 10)}度`;
  const failed = asked?.straight && asked.there && bend > 35;
  return `${where}、${failed ? "没能伸直、" : ""}${arm}`;
}
