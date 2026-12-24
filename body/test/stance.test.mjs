// How she stands, in words: from joints put here by hand, so that each word
// is tried without a figure and without her movements.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fingerTurns } from "../src/arms/index.ts";
import { shapes } from "../src/language/index.ts";
import { describeStance, steady } from "../src/index.ts";

const rest = {
  hips: [0, 1, 0],
  neck: [0, 1.45, 0],
  head: [0, 1.55, 0],
};
for (const [side, s] of [
  ["left", 1],
  ["right", -1],
])
  Object.assign(rest, {
    [side + "UpperArm"]: [0.15 * s, 1.4, 0],
    [side + "LowerArm"]: [0.4 * s, 1.4, 0],
    [side + "Hand"]: [0.65 * s, 1.4, 0],
    [side + "UpperLeg"]: [0.08 * s, 0.95, 0],
    [side + "LowerLeg"]: [0.08 * s, 0.5, 0],
    [side + "Foot"]: [0.08 * s, 0.1, 0],
  });
const spin = (degrees) => {
  const a = (degrees * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return ([x, y, z]) => [x * c + z * s, y, z * c - x * s];
};
// She stands with her arms down, turned to her left by so many degrees, with
// what a test changes in her own space before that.
function line({ turn = 0, joint = {}, x = 0, places = [], ...more } = {}) {
  const own = {
    ...rest,
    leftLowerArm: [0.18, 1.15, 0],
    leftHand: [0.2, 0.9, 0.02],
    rightLowerArm: [-0.18, 1.15, 0],
    rightHand: [-0.2, 0.9, 0.02],
    ...joint,
  };
  const round = spin(turn);
  const put = (p) => round(p).map((v, i) => v + (i ? 0 : x));
  const j = Object.fromEntries(
    Object.entries(own).map(([n, p]) => [n, put(p)]),
  );
  const palm = { left: j.leftHand, right: j.rightHand };
  const at = places.map(({ name, point }) => ({ name, point: put(point) }));
  return describeStance({
    ...{ joint: j, rest, palm, crown: 0.25 },
    fingers: { left: [], right: [] },
    turns: { left: {}, right: {} },
    head: { front: round([0, 0, 1]), up: [0, 1, 0] },
    gaze: round([0, 0, 1]),
    player: [0, 1, 6],
    seen: through(-0.2),
    places: { left: at, right: at },
    asked: {},
    ...{ lids: [0, 0], face: {}, fine: true, talking: false, doing: "" },
    ...more,
  });
}
const raised = (hand, elbow = [-0.3, 1.2, 0.2]) => ({
  joint: { rightLowerArm: elbow, rightHand: hand },
});
const ear = { name: "ear", point: [-0.12, 1.6, 0.05] };

test("at rest the line is short", () => {
  assert.equal(line(), "正对着对方站着，两手垂着");
});

// A picture a metre to each side of the middle, from this height on.
function through(low) {
  return ([x, y]) => [x, (y - low) / 1.5 - 1];
}

test("which way she faces the player, and which side of her is seen", () => {
  assert.match(line({ turn: 180 }), /^背对着对方站着.*看不见你的脸$/);
  // Turned to her own left, her right side is towards the player.
  assert.match(line({ turn: 90 }), /^侧着身、右边朝对方/);
  assert.match(line({ turn: -90 }), /^侧着身、左边朝对方/);
  assert.match(line({ turn: 360 }), /^正对着对方/);
  assert.match(line({ x: 0.6 }), /在画面右边/);
  // Turned round she is still where she was in the picture.
  assert.match(line({ x: 0.6, turn: 180 }), /在画面右边/);
});

test("standing, and how far down", () => {
  const down = (by) => {
    const joint = {};
    for (const [name, [x, y, z]] of Object.entries(rest))
      if (!/Foot|Hand|LowerArm/.test(name))
        joint[name] = [x, y - (/LowerLeg/.test(name) ? by / 2 : by), z];
    for (const s of ["left", "right"])
      joint[s + "Hand"] = [s === "left" ? 0.2 : -0.2, 0.9 - by, 0.02];
    return line({ joint });
  };
  assert.match(down(0.02), /站着/);
  assert.match(down(0.1), /微微蹲着/);
  assert.match(down(0.3), /对方蹲着/);
  assert.match(down(0.6), /蹲得很低/);
  const jump = Object.fromEntries(
    Object.entries(rest).map(([n, [x, y, z]]) => [n, [x, y + 0.2, z]]),
  );
  assert.match(line({ joint: jump }), /跳在半空/);
  assert.match(line({ joint: { leftFoot: [0.08, 0.3, 0] } }), /抬着左脚/);
});

test("a hand at a place, and on its way to none", () => {
  const near = raised([-0.14, 1.58, 0.08]);
  assert.match(line({ ...near, places: [ear] }), /右手在耳边，左手垂着/);
  // Nothing is there: only where the arm goes, and how far it is bent.
  assert.match(line(near), /右手伸向.*、手肘弯\d+度/);
  const out = raised([-0.64, 1.42, 0], [-0.4, 1.4, 0]);
  assert.match(line(out), /右手伸向外侧、手臂伸直/);
  assert.match(line(raised([-0.16, 1.9, 0], [-0.16, 1.65, 0])), /举过头顶/);
});

test("what was asked of a hand and did not come about", () => {
  const near = raised([-0.14, 1.58, 0.08]);
  const asked = { place: "headTop", point: [0, 1.8, 0], miss: 0.08 };
  const right = { ...asked, there: true, touches: true };
  assert.match(
    line({ ...near, asked: { right } }),
    /右手没够到头顶、还差8厘米/,
  );
  // On the way it has not failed, and what touches nothing may stay off.
  const say = (more) =>
    line({ ...near, asked: { right: { ...right, ...more } } });
  assert.doesNotMatch(say({ there: false }), /没够到/);
  assert.match(say({ touches: false }), /右手在头顶/);
  const bent = { miss: 0, there: true, touches: false, straight: true };
  assert.match(line({ ...near, asked: { right: bent } }), /没能伸直/);
});

test("both hands, and what the player does not see", () => {
  const joint = { rightHand: [-0.03, 1.1, 0.2], leftHand: [0.01, 1.1, 0.2] };
  assert.match(line({ joint }), /两手碰在一起/);
  const hidden = { rightHand: [-0.05, 1.05, -0.12] };
  assert.match(line({ joint: hidden }), /看不见你的右手$/);
  assert.match(line({ seen: through(0.07) }), /看不见你的脚$/);
  assert.match(line({ seen: through(0.7) }), /看不见你的膝盖以下$/);
  assert.match(line({ seen: through(1.1) }), /看不见你的腰以下$/);
});

test("what her fingers show, by the nearest shape", () => {
  const shown = (digits, [fan = 0, ...more] = [], off = 0.04) => {
    const curls = [...digits].map((d) => 1 - d / 9 + off);
    const turns = (side) =>
      fingerTurns(side, curls, [fan, more[0] ?? 0, more[1] ?? 0, 0]);
    return line({ turns: { left: {}, right: turns("right") } });
  };
  assert.match(shown("09900", [1.1]), /右手（比2）垂着，左手垂着/);
  assert.match(shown("09000"), /右手（食指）/);
  assert.match(shown("90000"), /右手（竖拇指）/);
  assert.match(shown("99999", [1]), /右手（张开）/);
  assert.match(shown("00000"), /右手（拳）/);
  assert.match(shown("32222", [0, 0, 1]), /右手（猫爪）/);
  // Relaxed hands are not worth a word, nor is what looks like no shape.
  assert.match(shown("76655", [0.3]), /两手垂着/);
  assert.match(shown("90909"), /两手垂着/);
  assert.match(line(), /两手垂着/, "a figure without fingers");
});

test("a shape that both hands make together", () => {
  const { straight, fan, pinch, hook, opposed } = shapes.find(
    (s) => s.name === "heart",
  ).fingers;
  const curls = straight.map((v) => 1 - v);
  const turns = (side) => fingerTurns(side, curls, [fan, pinch, hook, opposed]);
  const both = { left: turns("left"), right: turns("right") };
  const joint = { rightHand: [-0.02, 1.1, 0.2], leftHand: [0.02, 1.1, 0.2] };
  assert.match(line({ joint, turns: both }), /，两手合成的心$/);
  // One hand alone cannot make it.
  assert.doesNotMatch(line({ turns: both }), /合成的心/);
});

test("her eyes and her face", () => {
  assert.match(line({ lids: [1, 1] }), /闭着眼/);
  assert.match(line({ lids: [0, 1] }), /右眼闭着/);
  assert.doesNotMatch(line({ lids: [1, 1] }), /表情/);
  assert.match(line({ gaze: [0.8, 0, 0.6] }), /眼睛看向左边/);
  assert.doesNotMatch(line({ gaze: undefined }), /眼睛/, "only a glance");
  const pout = {
    ...{ MouthPucker: 0.55, CheekPuff: 0.75, MouthSmileLeft: 0 },
    ...{ BrowDownLeft: 0.55, BrowDownRight: 0.55 },
    ...{ MouthFrownLeft: 0.3, MouthFrownRight: 0.3 },
  };
  assert.match(line({ face: pout }), /表情是嘟嘴/);
  const trace = { MouthSmileLeft: 0.12, MouthSmileRight: 0.12 };
  assert.doesNotMatch(line({ face: trace }), /表情/);
  assert.match(line({ face: { ...trace, TongueOut: 1 } }), /舌头/);
});

test("the line changes when she does, not for a blink", () => {
  // One letter for each quarter of a second; what is told, and when.
  const told = (moments) => {
    const tell = steady();
    return [...moments]
      .flatMap((words, i) => tell(i / 4, words) ?? [])
      .join("");
  };
  assert.equal(told("aaaaaaaa"), "a");
  assert.equal(told("aaaaaxaaaaa"), "a", "a blink is seen once");
  assert.equal(told("aaaaaabbcccccc"), "abc");
  assert.equal(told("aaaaaabbccdddd"), "abd", "what held for a moment only");
  assert.equal(told("aaaaaa123456789"), "a48", "a movement without a rest");
  // The same with one look a second, as in the background.
  const slow = steady();
  const lines = [..."aaaxaaabbb"].map((words, i) => slow(i, words) ?? "");
  assert.equal(lines.join(""), "ab");
});

test("when only a part of her is seen, it is said which", () => {
  // Only what is between two heights.
  const between =
    (low, high) =>
    ([x, y]) => [x, (2 * (y - low)) / (high - low) - 1];
  assert.match(line({ seen: between(-0.1, 0.3) }), /只看得见你的脚$/);
  assert.match(line({ seen: between(-0.1, 0.7) }), /只看得见你的腿$/);
  assert.match(line({ seen: between(2, 3) }), /看不见你$/);
});

test("on her knees, on her heels and on the floor", () => {
  // The heights of hips and knees; her leg is 0.85 m.
  const at = (hips, left, right) => ({
    joint: {
      hips: [0, hips, 0],
      leftLowerLeg: [0.08, left, 0.1],
      rightLowerLeg: [-0.08, right, 0.1],
    },
  });
  assert.match(line(at(0.51, 0.06, 0.06)), /正对着对方跪着，/);
  assert.match(line(at(0.27, 0.06, 0.06)), /跪坐着，/);
  assert.match(line(at(0.51, 0.06, 0.45)), /单膝跪着、左膝着地，/);
  assert.match(line(at(0.17, 0.3, 0.3)), /坐在地上，/);
  assert.match(line(at(0.45, 0.44, 0.44)), /蹲/, "not before she is there");
});
