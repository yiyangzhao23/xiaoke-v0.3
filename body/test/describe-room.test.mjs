// The room in words, from a small room made here.
import assert from "node:assert/strict";
import { test } from "node:test";
import { describeRoom, whereIn } from "../src/index.ts";

const room = {
  name: "小屋",
  floor: { wide: 5, deep: 4 },
  start: { at: [0, 0], face: 0 },
  things: [
    {
      id: "desk",
      name: "书桌",
      at: [-1.8, 0, -1],
      face: 90,
      size: [1.4, 0.75, 0.7],
      top: 0.75,
    },
    {
      id: "chair",
      name: "椅子",
      at: [-1, 0, -1],
      face: -90,
      size: [0.5, 0.9, 0.5],
      sit: { at: [0, 0.45, 0], face: 0 },
    },
    {
      id: "cup",
      name: "杯子",
      at: [-1.8, 0.75, -0.6],
      face: 0,
      size: [0.1, 0.1, 0.1],
      hold: [{ at: [0, 0.05, 0] }],
    },
    { id: "plant", name: "花", at: [2, 0, 1.5], face: 0, size: [0.4, 1, 0.4] },
  ],
};

test("each thing is told once, with what is on it and what it stands beside", () => {
  assert.equal(
    describeRoom(room),
    "小屋，宽5米，深4米。里面有：书桌（能放东西），上面有杯子（能拿）；椅子（能坐），挨着书桌；花。",
  );
});

test("where she is goes by the nearest thing, turned as it stands", () => {
  // The desk is turned: 1.4 m along z, 0.7 m along x.
  assert.equal(whereIn(room, -1.8, 0.1), "书桌旁边");
  assert.equal(whereIn(room, 0, 0), "中间");
  assert.equal(whereIn(room, 2, 0.9), "花旁边");
  assert.equal(whereIn(room, 2.3, -1), "边上");
});

test("on what lies flat she stands, unless something is beside her", () => {
  const rug = { id: "rug", name: "地毯", at: [0, 0, 0], face: 0 };
  const things = [...room.things, { ...rug, size: [2, 0.01, 2] }];
  assert.equal(whereIn({ ...room, things }, 0.6, 0.6), "地毯上");
  assert.equal(whereIn({ ...room, things }, -0.5, -0.9), "椅子旁边");
});
