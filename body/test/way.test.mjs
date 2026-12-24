// The way through every room file: from anywhere to every thing, checked by
// going along it in small steps.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { away, beside } from "../src/room/room.ts";
import { thingOf, wayTo } from "../src/index.ts";

const close = (a, b) =>
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a}, not ${b}`));

const folder = new URL("../../page/src/place/rooms/", import.meta.url);
for (const name of readdirSync(folder)) {
  const room = JSON.parse(readFileSync(new URL(name, folder), "utf8"));
  const { wide, deep } = room.floor;
  const solid = room.things.filter((t) => t.solid);
  // Everywhere she can stand.
  const spots = [];
  for (let x = -wide / 2 + 0.3; x < wide / 2 - 0.28; x += 0.4)
    for (let z = -deep / 2 + 0.3; z < deep / 2 - 0.28; z += 0.4)
      if (
        room.things.every((t) => !beside(t) || t.at[1] || away(t, x, z) > 0.32)
      )
        spots.push([x, z]);
  // The nearest she comes to something on the way, but for its last piece.
  function clear(from, { through, at }, but) {
    let least = Infinity;
    let a = from;
    for (const b of [...through, at]) {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02);
      for (let i = 0; i <= n; i++) {
        const [x, z] = [0, 1].map((k) => a[k] + ((b[k] - a[k]) * i) / (n || 1));
        assert.ok(Math.abs(x) < wide / 2 && Math.abs(z) < deep / 2);
        for (const t of solid)
          if (t !== but) least = Math.min(least, away(t, x, z));
      }
      a = b;
    }
    return least;
  }
  const facing = (at, face, [x, , z]) => {
    const to = (Math.atan2(x - at[0], z - at[1]) * 180) / Math.PI;
    return Math.abs(((((to - face) % 360) + 540) % 360) - 180);
  };

  test(`${name}: from everywhere she comes to every thing and faces it`, () => {
    assert.ok(spots.length > 20);
    for (const from of spots)
      for (const thing of room.things) {
        const way = wayTo(room, from, { to: thing.name });
        const least = way.at && clear(from, way);
        assert.ok(least > 0.3, `${thing.name} from ${from}: ${least}`);
        const { at } = way;
        const gap = away(thing, ...at);
        if (!beside(thing)) assert.equal(gap, 0);
        else {
          const most = thing.hold ? 0.7 : 0.5;
          assert.ok(gap > 0.15 && gap < most, `${thing.name}: ${gap}`);
          assert.ok(facing(at, way.face, thing.at) < 1, thing.name);
        }
      }
  });

  test(`${name}: to every seat with her back to it, and away again`, () => {
    for (const thing of room.things.filter((t) => t.sit))
      for (const from of spots) {
        const way = wayTo(room, from, { to: thing.id, sit: true });
        const least = way.at && clear(from, way, thing);
        assert.ok(least > 0.3, `from ${from}: ${least}`);
        const { at } = way;
        assert.ok(away(thing, ...at) < 0.2 && away(thing, ...at) > 0.1);
        assert.ok(facing(at, way.face, thing.at) > 150);
        const back = wayTo(room, at, { to: from });
        assert.ok(back.at && clear(at, back, thing) > 0.3);
        // In a corner between two things she stops just before it.
        const off = Math.hypot(back.at[0] - from[0], back.at[1] - from[1]);
        assert.ok(off < 0.3, `${from}: ${off}`);
      }
  });

  test(`${name}: every thing is found by each of its names`, () => {
    for (const t of room.things)
      for (const word of [t.id, t.name, ...(t.also ?? [])]) {
        assert.equal(thingOf(room, word), t, word);
        assert.equal(thingOf(room, `${word}旁边`), t, word);
      }
    assert.equal(thingOf(room, "冰箱"), undefined);
  });
}

test("round a table that is in the way, and not when nothing is", () => {
  const table = { id: "t", name: "桌子", at: [0, 0, 0], face: 0, solid: true };
  const room = { floor: { wide: 6, deep: 6 }, things: [] };
  room.things.push({ ...table, size: [2, 0.7, 1] });
  const from = [0.2, 2];
  const goal = { to: [0.2, -2] };
  const { through } = wayTo(room, from, goal);
  assert.equal(through.length, 2);
  assert.ok(through[0][0] > 1, "the shorter side");
  assert.deepEqual(wayTo({ ...room, things: [] }, from, goal), {
    through: [],
    at: goal.to,
    face: 180,
  });
});

test("to the player she stops before them, or at the edge of the floor", () => {
  const room = { floor: { wide: 6, deep: 6 }, things: [] };
  const at = (to, from = [0, -1]) => wayTo(room, from, { to, off: 1 });
  close(at([0, 2.5]).at, [0, 1.5]);
  close([at([0, 2.5]).face], [0]);
  assert.ok(Math.abs(at([0, 5]).at[1] - 2.72) < 0.01);
  assert.deepEqual(at([0, -0.5]).at, [0, -1], "she is there already");
});

test("without a way she says why", () => {
  const box = (id, at, size) => ({
    id,
    name: id,
    at,
    face: 0,
    size,
    solid: true,
  });
  const room = {
    floor: { wide: 6, deep: 6 },
    things: [
      box("墙", [0, 0, 0], [6, 1, 0.2]),
      box("花", [0, 0, -2], [0.3, 1, 0.3]),
    ],
  };
  const cannot = (goal) => wayTo(room, [0, 2], goal).cannot;
  assert.equal(cannot({ to: "花" }), "过不去");
  assert.equal(cannot({ to: "冰箱" }), "这里没有冰箱");
  assert.equal(cannot({ to: "墙", sit: true }), "墙不能坐");
});
