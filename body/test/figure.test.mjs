// The map of what a figure has on it: names, places, counts and colours, from
// pieces made here, so that no figure has to be in the repository.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix4,
  MeshBasicMaterial,
  DataTexture,
  Skeleton,
  SkinnedMesh,
} from "three";
import { colourName, describeFigure, mapFigure } from "../src/index.ts";
import { piecesOf } from "../src/three-vrm/index.ts";

const joint = {
  hips: [0, 1, 0],
  upperChest: [0, 1.3, 0],
  neck: [0, 1.45, 0],
  head: [0, 1.55, 0],
  leftUpperLeg: [0.08, 0.95, 0],
  rightUpperLeg: [-0.08, 0.95, 0],
  leftFoot: [0.08, 0.1, 0],
  rightFoot: [-0.08, 0.1, 0],
  leftHand: [0.6, 1.4, 0],
  rightHand: [-0.6, 1.4, 0],
};
// A box of a size around a middle, on one bone.
const piece = (material, on, at, size, colours, mesh = material) => ({
  names: [material, mesh, ""],
  skin: /SKIN/.test(material),
  on,
  bones: { [on]: 1 },
  low: at.map((x) => x - size / 2),
  high: at.map((x) => x + size / 2),
  area: 1,
  colours: Object.fromEntries(colours.map((c, i) => [c, 1 - i * 0.2])),
});
const map = (pieces, notes, moves = {}) =>
  mapFigure({ pieces, joint, moves }, notes);
const only = (m) => {
  assert.equal(m.things.length, 1, JSON.stringify(m.things));
  return m.things[0];
};

test("two wings are one butterfly, two meshes are two", () => {
  const wings = (x, mesh) => [
    piece("蝴蝶", "head", [x, 1.7, 0.1], 0.1, ["黑", "黄"], mesh),
    piece("蝴蝶", "head", [x - 0.05, 1.7, 0.1], 0.1, ["黑", "黄"], mesh),
  ];
  const t = only(map([...wings(-0.1, "a"), ...wings(-0.12, "b")]));
  assert.deepEqual(
    [t.thing, t.on, t.side, t.count, t.sure, t.each.length],
    ["蝴蝶", "head", "right", 2, false, 2],
  );
  assert.ok(t.at[0] > 0, "outer is away from her middle on either side");
});

test("on the skirt, hips and upper leg are one place", () => {
  const at = (on, x) =>
    piece("蝴蝶", on, [x, 0.9, 0.1], 0.05, ["黑"], `on ${on}`);
  const t = only(map([at("hips", -0.2), at("rightUpperLeg", -0.3)]));
  assert.equal(t.count, 2);
});

test("white flowers and black ones are told apart", () => {
  const m = map([
    piece("rose", "head", [0.1, 1.7, 0], 0.05, ["白"], "a"),
    piece("rose", "head", [0.2, 1.7, 0], 0.05, ["黑", "深灰"], "b"),
  ]);
  assert.deepEqual(m.things.map((t) => t.colours[0]).sort(), ["白", "黑"]);
});

test("a name has to fit its place, and is a whole word", () => {
  const nameOf = (material, on) =>
    map([piece(material, on, [0, 1, 0], 0.3, ["黑"])]).things[0]?.thing;
  assert.equal(nameOf("N00_Shoes_01_CLOTH", "hips"), undefined);
  assert.equal(nameOf("N00_Shoes_01_CLOTH", "leftFoot"), "鞋");
  assert.equal(nameOf("Material", "head"), undefined);
  assert.equal(nameOf("Plane.010", "hips"), undefined);
  assert.equal(nameOf("Cape", "upperChest"), "斗篷");
  assert.equal(nameOf("Escape", "head"), undefined);
  assert.equal(nameOf("Jellyfish hat.002", "head"), "帽子");
  assert.equal(
    map([piece("Plane.010", "hips", [0, 1, 0], 0.3, ["黑"])]).unnamed.length,
    1,
  );
});

test("a long top is worn on the chest, though the hips hold most of it", () => {
  const top = piece("Tops_01_CLOTH", "hips", [0, 1.1, 0], 0.6, ["白"]);
  top.bones = { hips: 3, upperChest: 1 };
  assert.match(describeFigure(map([top])), /上身：白上衣/);
});

test("notes name, count, colour, add and leave out", () => {
  const m = map(
    [
      piece("Plane", "head", [0.1, 1.7, 0], 0.1, ["灰"], "a"),
      piece("Plane", "head", [0.2, 1.8, 0], 0.1, ["灰"], "b"),
      piece("hat", "head", [0, 1.8, 0], 0.4, ["白"], "c"),
    ],
    [
      { of: ["a", "b"], thing: "星星", unit: "颗", count: 2, colours: ["金"] },
      { of: ["c"], thing: "" },
      { thing: "手套", on: ["leftHand", "rightHand"], colours: ["白"] },
    ],
  );
  assert.deepEqual(
    m.things.map((t) => [t.thing, t.on, t.count, t.sure]),
    [
      ["星星", "head", 2, true],
      ["手套", "leftHand", 1, false],
      ["手套", "rightHand", 1, false],
    ],
  );
  const words = describeFigure(m);
  assert.match(words, /^你站着/);
  assert.match(words, /左边两颗金星星/);
  assert.match(words, /手上：白手套/);
});

test("a count that somebody made is not spread over places it does not fit", () => {
  const m = map(
    [
      piece("x", "head", [0.1, 1.7, 0], 0.05, ["白"], "a"),
      piece("x", "hips", [0.2, 1, 0], 0.05, ["白"], "b"),
    ],
    [{ of: ["x"], thing: "星星", unit: "颗", count: 5 }],
  );
  assert.deepEqual(
    m.things.map((t) => [t.count, t.sure]),
    [
      [1, false],
      [1, false],
    ],
  );
});

test("a painted leg is told, plain skin and a covered leg are not", () => {
  const skin = (on, x, colour) =>
    piece("Body_SKIN", on, [x, 0.5, 0], 0.1, [colour]);
  const face = piece("Body_SKIN", "head", [0, 1.6, 0], 0.2, ["米"]);
  const legs = [
    skin("leftUpperLeg", 0.08, "米"),
    skin("rightUpperLeg", -0.08, "绿"),
  ];
  assert.match(describeFigure(map([face, ...legs])), /腿脚：右腿绿色/);
  const socks = [{ thing: "长袜", on: ["rightLowerLeg"], colours: ["绿"] }];
  const words = describeFigure(
    mapFigure(
      {
        pieces: [face, ...legs],
        joint: { ...joint, rightLowerLeg: [-0.08, 0.5, 0] },
        moves: {},
      },
      socks,
    ),
  );
  assert.match(words, /右边绿长袜/);
  assert.doesNotMatch(words, /右腿/);
});

test("only a face that can be seen to move is offered", () => {
  const m = map([], [], {
    TongueOut: 0.02,
    EyeBlinkLeft: 0.01,
    MouthSmileLeft: 0.01,
    JawLeft: 0.003,
    cheekPuff: 0.012,
    MouthLeft: 0.01,
    MouthRight: 0.01,
    EyeWideRight: 0.01,
  });
  assert.deepEqual(
    m.faces.map((f) => [f.call, f.name]),
    [
      ["TongueOut", "TongueOut"],
      ["CheekPuff", "cheekPuff"],
      ["MouthLeft", "MouthLeft"],
      ["MouthRight", "MouthRight"],
      ["MouthSmileLeft", "MouthSmileLeft"],
      ["EyeBlinkLeft", "EyeBlinkLeft"],
      ["EyeWideRight", "EyeWideRight"],
    ],
  );
  assert.match(describeFigure(m), /\{"face":\{"CheekPuff":1\}\}.*鼓腮/);
  assert.match(
    describeFigure(m),
    /MouthLeft\/Right 嘴歪向左\/右边，MouthSmileLeft 左嘴角笑，EyeWideRight 右眼睁大。$/,
  );
  assert.doesNotMatch(describeFigure(map([])), /脸还会/);
});

test("a word is not offered twice, and one the face has not is named", () => {
  const m = map([], [], { TongueOut: 0.02 });
  assert.equal(m.faces[0].word, "tongue");
  assert.doesNotMatch(describeFigure(m), /TongueOut|\n/);
  const cannot = (moves) => map([], [], moves).cannot.map((c) => c.word);
  const fine = { MouthSmileLeft: 0.01, happy: 0.02 };
  assert.deepEqual(cannot({ ...fine, TongueOut: 0.02 }), []);
  assert.deepEqual(cannot(fine), ["tongue"]);
  assert.match(describeFigure(map([], [], fine)), /这张脸做不出：tongue。/);
});

test("colours have the names people give them", () => {
  const names = {
    "#000000": "黑",
    "#ffffff": "白",
    "#808080": "灰",
    "#d01020": "红",
    "#a8c840": "黄绿",
    "#f0d020": "黄",
    "#2030c0": "蓝",
    "#f0a0c0": "粉",
    "#6a4020": "棕",
    "#208040": "绿",
  };
  for (const [hex, name] of Object.entries(names)) {
    const [r, g, b] = [1, 3, 5].map(
      (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
    );
    assert.equal(colourName(r, g, b), name, hex);
  }
});

// A figure of two bones with one triangle at her left ear, red on a texture
// whose other half is blue. Older files look the other way.
function small(metaVersion) {
  const s = metaVersion === "0" ? -1 : 1;
  const hips = new Bone();
  const head = new Bone();
  hips.position.set(0, 1, 0);
  head.position.set(0, 0.5, 0);
  hips.add(head);
  const scene = new Group();
  scene.add(hips);
  scene.updateMatrixWorld(true);
  const shape = new BufferGeometry();
  const put = (name, size, values) =>
    shape.setAttribute(
      name,
      new BufferAttribute(new Float32Array(values), size),
    );
  put(
    "position",
    3,
    [0.1, 1.6, 0.05, 0.2, 1.6, 0.05, 0.1, 1.7, 0.05].map((x, i) =>
      i % 3 === 1 ? x : x * s,
    ),
  );
  put("uv", 2, [0.1, 0.5, 0.2, 0.5, 0.1, 0.6]);
  put("skinIndex", 4, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  put("skinWeight", 4, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  const picture = new DataTexture(
    new Uint8Array([210, 20, 30, 255, 20, 40, 200, 255]),
    2,
    1,
  );
  const material = new MeshBasicMaterial({ map: picture });
  material.name = "ribbon";
  const mesh = new SkinnedMesh(shape, material);
  scene.add(mesh);
  mesh.bind(new Skeleton([hips, head]), new Matrix4());
  return {
    scene,
    head,
    vrm: {
      scene,
      meta: { metaVersion },
      humanoid: { humanBones: { hips: { node: hips }, head: { node: head } } },
    },
  };
}
test("a piece is read from the file's own pose, whichever way it looks", () => {
  for (const version of ["0", "1"]) {
    const { vrm, scene, head } = small(version);
    const rest = piecesOf(vrm);
    head.rotation.set(0.5, 1, 0);
    head.position.y = 0.2;
    scene.updateMatrixWorld(true);
    assert.deepEqual(piecesOf(vrm), rest, "her pose does not matter");
    const t = only(mapFigure(rest));
    assert.deepEqual(
      [t.thing, t.on, t.side, t.colours],
      ["蝴蝶结", "head", "left", ["红"]],
    );
    t.at.forEach((x, k) =>
      assert.ok(Math.abs(x - [0.15, 0.15, 0.05][k]) < 1e-6, String(t.at)),
    );
  }
});
