// How she stands, kneels, sits or lies, which way she faces, how she leans, and
// where in the picture she is.
import {
  add,
  cross,
  degree,
  dot,
  size,
  sub,
  times,
  unit,
  type Vec,
} from "../../maths/index.ts";
import { angle, her, sides, type Stand, type Ways } from "./stand.ts";

/** The first parts of the line. */
export function describePosture(s: Stand, ways: Ways): string[] {
  const lying = lies(s);
  if (lying) return [lying];
  return [facing(ways) + posture(s), ...trunk(s, ways)];
}

// Which way she faces the player.
function facing({ front, left, toPlayer }: Ways): string {
  const off = angle(front, toPlayer);
  // The side of hers that is turned to the player.
  const side = her[dot(left, toPlayer) > 0 ? "left" : "right"];
  if (off < 25) return "正对着对方";
  if (off < 65) return `斜对着对方、${side}肩在前，`;
  if (off < 115) return `侧着身、${side}边朝对方，`;
  if (off < 155) return `斜背对着对方、${side}肩朝对方，`;
  return "背对着对方";
}

// Which knees are on the floor, and whether her seat is: from where the joints
// are, so that it is said when she is there and not when she begins. Lengths
// are parts of her leg.
function down({ joint: j, rest }: Stand) {
  const leg = rest.leftUpperLeg[1] - rest.leftFoot[1];
  const knees = sides.filter((side) => j[side + "LowerLeg"][1] < 0.12 * leg);
  const hips = j.hips[1] / leg;
  const [l, r] = [j.leftFoot, j.rightFoot];
  const wide = hips < 0.5 && size([l[0] - r[0], 0, l[2] - r[2]]) > 1.5 * leg;
  return { knees, wide, seat: hips < 0.26, heels: hips < 0.45 };
}
// Her hips are down and tipped over: on which side of her she lies.
function lies(s: Stand): string | undefined {
  const { joint: j } = s;
  const left = unit(sub(j.leftUpperLeg, j.rightUpperLeg));
  const middle = times(add(j.leftUpperLeg, j.rightUpperLeg), 0.5);
  const up = unit(sub(j.spine ?? j.neck, middle));
  if (!down(s).seat || up[1] > 0.5) return;
  const front = cross(left, up);
  if (front[1] > 0.6) return "仰面躺在地上";
  if (front[1] < -0.6) return "趴在地上";
  return `${her[left[1] < 0 ? "left" : "right"]}侧着地躺着、上身撑起来`;
}
function low(s: Stand): string | undefined {
  const { knees, wide, seat, heels } = down(s);
  if (wide) return "坐在地上、两脚伸向两边";
  if (seat) return "坐在地上";
  if (knees.length === 2) return heels ? "跪坐着" : "跪着";
  if (knees.length) return `单膝跪着、${her[knees[0]]}膝着地`;
}

// Upright, or how far down; and where in the picture.
function posture(s: Stand): string {
  const { joint: j, rest, seen } = s;
  const foot = (of: Record<string, Vec>) =>
    Math.min(of.leftFoot[1], of.rightFoot[1]);
  const tall = (j.hips[1] - foot(j)) / (rest.hips[1] - foot(rest));
  const up = foot(j) - foot(rest);
  const how =
    low(s) ??
    (up > 0.05
      ? "跳在半空"
      : tall > 0.93
        ? "站着"
        : tall > 0.78
          ? "微微蹲着"
          : tall > 0.5
            ? "蹲着"
            : "蹲得很低");
  const [aside] = seen(j.hips);
  return Math.abs(aside) > 0.3
    ? `${how}、在画面${aside > 0 ? "右" : "左"}边`
    : how;
}

// Leaning, and a foot that is up.
function trunk(s: Stand, { front, left }: Ways): string[] {
  const { joint: j } = s;
  const back = unit(sub(j.neck, j.hips));
  const ahead = Math.asin(dot(back, front)) / degree;
  const aside = Math.asin(dot(back, left)) / degree;
  const said: string[] = [];
  if (ahead > 24) said.push("弯着腰");
  else if (ahead > 13) said.push("身子往前倾");
  else if (ahead < -13) said.push("身子往后仰");
  if (Math.abs(aside) > 13)
    said.push(`身子往${her[aside > 0 ? "left" : "right"]}歪`);
  const lifted = j.leftFoot[1] - j.rightFoot[1];
  if (!low(s) && Math.abs(lifted) > 0.08)
    said.push(`抬着${her[lifted > 0 ? "left" : "right"]}脚`);
  return said;
}
