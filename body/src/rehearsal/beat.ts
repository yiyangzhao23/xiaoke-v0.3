// What is said of one beat besides how she stands: how far parts of her went to
// and fro in it, and the worst that went wrong.
import { about, degree, sub, turned, vec, type Vec } from "../maths/index.ts";
import type { Side } from "../score/index.ts";
import type { Moment } from "./look.ts";

// From here on it is worth a word: metres, and degrees a second.
const least = { inside: 0.01, slide: 0.01, quick: 1200 };
const moved = 0.03;

const axes = ["左右", "上下", "前后"];
const her = { left: "左", right: "右" };
const bones: Record<string, string> = {
  hips: "腰",
  spine: "肚子",
  chest: "胸口",
  upperChest: "胸口",
  neck: "脖子",
  head: "头",
  clothes: "衣服",
  Shoulder: "肩",
  UpperArm: "上臂",
  LowerArm: "前臂",
  Hand: "手",
  UpperLeg: "大腿",
  LowerLeg: "小腿",
  Foot: "脚",
};
function boneWord(name: string) {
  const [, side, part] = name.match(/^(left|right)(.+)$/) ?? [];
  if (!side) return bones[name] ?? name;
  return her[side as Side] + (bones[part] ?? "手指");
}
const cm = (metres: number) => `${Math.round(100 * metres)}厘米`;

export type Watch = {
  /** Every frame of the beat goes through here. */
  see(moment: Moment): void;
  moves(): string[];
  faults(): string[];
};

/** Looks at one beat. */
export function watchBeat(): Watch {
  const ways = createWays();
  const worst = createWorst();
  return {
    see(moment) {
      ways.see(moment);
      worst.see(moment);
    },
    moves: ways.told,
    faults: worst.told,
  };
}

// ---- how far she moves -----------------------------------------------------------

// Where the parts of her are whose way is told: hips and feet from where she
// stands, the rest from her hips.
function parts({ frame, now }: Moment): [string, Vec][] {
  const [x, z, yaw] = frame.ground;
  const home = about([0, 1, 0], -yaw * degree);
  const from = (name: string, o: Vec) => turned(home, sub(now[name].p, o));
  const hips = now.hips.p;
  return [
    ["腰", from("hips", [x, 0, z])],
    ["头", from("head", hips)],
    ["左手", from("leftHand", hips)],
    ["右手", from("rightHand", hips)],
    ["左脚", from("leftFoot", [x, 0, z])],
    ["右脚", from("rightFoot", [x, 0, z])],
  ];
}

function createWays() {
  const reach = new Map<string, { low: Vec; high: Vec }>();
  return {
    see(moment: Moment) {
      for (const [name, p] of parts(moment)) {
        const { low, high } = reach.get(name) ?? { low: p, high: p };
        reach.set(name, {
          low: vec((k) => Math.min(low[k], p[k])),
          high: vec((k) => Math.max(high[k], p[k])),
        });
      }
    },
    told: () =>
      [...reach].flatMap(([name, { low, high }]) => {
        const far = sub(high, low);
        const most = Math.max(...far);
        if (most < moved) return [];
        return [`${name}${axes[far.indexOf(most)]}${cm(most)}`];
      }),
  };
}

// ---- what is wrong ---------------------------------------------------------------

function createWorst() {
  const worst = { inside: 0, slide: 0, quick: 0 };
  const words: Partial<Record<keyof typeof worst, string>> = {};
  const note = (what: keyof typeof worst, much: number, word: string) => {
    if (much < least[what] || much <= worst[what]) return;
    worst[what] = much;
    words[what] = word;
  };
  return {
    see({ wrong: { inside, slide, quick } }: Moment) {
      note(
        "inside",
        inside.deep,
        `${her[inside.side]}手进了${boneWord(inside.on)}${cm(inside.deep)}`,
      );
      note(
        "slide",
        slide.far,
        `${her[slide.side]}脚在地上滑了${cm(slide.far)}`,
      );
      const turn = quick.turn / degree;
      note(
        "quick",
        turn,
        `${boneWord(quick.joint)}转得太快，每秒${Math.round(turn / 10) * 10}度`,
      );
    },
    told: () => Object.values(words),
  };
}
