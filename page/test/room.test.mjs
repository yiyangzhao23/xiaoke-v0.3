// Every room file: its things are built, and their measures are true, since
// she sits on them, walks round them and takes them.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Box3, Raycaster, Vector3 } from "three";
import { createRoom } from "../src/place/room/index.ts";

const folder = new URL("../src/place/rooms/", import.meta.url);
for (const name of readdirSync(folder)) {
  const file = JSON.parse(readFileSync(new URL(name, folder), "utf8"));
  const room = createRoom(file);
  room.object.updateMatrixWorld(true);
  // A point of a thing's own place, in the room.
  const placed = (t, [x, y, z]) =>
    room.things.get(t.id).localToWorld(new Vector3(x, y, z));
  const down = (p, above) => {
    const ray = new Raycaster(p.clone().setY(above), new Vector3(0, -1, 0));
    return above - (ray.intersectObject(room.object)[0]?.distance ?? NaN);
  };
  const near = (a, b, within, what) =>
    assert.ok(Math.abs(a - b) <= within, `${what}: ${a}, not ${b}`);

  test(`${name}: the sizes are those of the shapes`, () => {
    for (const t of file.things) {
      const thing = room.things.get(t.id);
      const turn = thing.rotation.y;
      thing.rotation.y = 0;
      thing.updateMatrixWorld(true);
      const box = new Box3().setFromObject(thing, true);
      thing.rotation.y = turn;
      thing.updateMatrixWorld(true);
      const size = box.getSize(new Vector3()).toArray();
      size.forEach((v, i) => near(v, t.size[i], 0.012, `${t.name}, side ${i}`));
      near(box.min.y, t.at[1], 0.012, `${t.name} stands`);
    }
  });

  test(`${name}: seats, tops and places to hold are where they are said`, () => {
    for (const t of file.things) {
      const above = t.at[1] + t.size[1] + 0.5;
      if (t.sit) {
        const p = placed(t, t.sit.at);
        near(down(p, p.y + 0.15), p.y, 0.012, `${t.name}, the seat`);
      }
      if (t.top)
        near(down(placed(t, [0, 0, 0]), above), t.top, 0.012, `${t.name}, top`);
      for (const { at } of t.hold ?? [])
        at.forEach((v, i) =>
          assert.ok(
            i === 1
              ? v >= 0 && v <= t.size[1]
              : Math.abs(v) <= t.size[i] / 2 + 0.01,
            `${t.name} is not held at itself`,
          ),
        );
    }
  });

  test(`${name}: everything is in the room, on something, and in nobody's way`, () => {
    const { wide, deep } = file.floor;
    // The corners of its foot, and points along its edges.
    const foot = (t, more = 0) => {
      const out = [];
      for (let a = -1; a <= 1; a += 0.25)
        for (let b = -1; b <= 1; b += 0.25)
          out.push(
            placed(t, [
              a * (t.size[0] / 2 + more),
              0,
              b * (t.size[2] / 2 + more),
            ]),
          );
      return out;
    };
    const inside = (t, p) => {
      const q = room.things.get(t.id).worldToLocal(p.clone());
      return Math.abs(q.x) < t.size[0] / 2 && Math.abs(q.z) < t.size[2] / 2;
    };
    const solid = file.things.filter((t) => t.solid);
    for (const t of file.things) {
      for (const p of foot(t))
        assert.ok(
          Math.abs(p.x) <= wide / 2 + 0.01 && Math.abs(p.z) <= deep / 2 + 0.01,
          `${t.name} is in the wall`,
        );
      if (t.hold && t.at[1] > 0.02)
        assert.ok(
          file.things.some(
            (o) => o.top === t.at[1] && foot(t).every((p) => inside(o, p)),
          ),
          `${t.name} hangs in the air`,
        );
    }
    for (const t of solid)
      for (const o of solid)
        if (o !== t)
          assert.ok(!foot(t).some((p) => inside(o, p)), `${t.name}, ${o.name}`);
    const start = new Vector3(file.start.at[0], 0, file.start.at[1]);
    for (const t of file.things.filter((t) => t.solid || t.hold))
      assert.ok(
        start.distanceTo(placed(t, [0, 0, 0])) >
          0.4 + Math.max(t.size[0], t.size[2]) / 2,
        `she starts in ${t.name}`,
      );
  });

  test(`${name}: from outside a wall nothing high hides her`, () => {
    const { wide, deep } = file.floor;
    for (const [x, z] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ])
      for (const aside of [-0.5, 0, 0.5]) {
        const view = new Vector3(
          x * (wide / 2 + 2) + aside * z * wide,
          1.2,
          z * (deep / 2 + 2) + aside * x * deep,
        );
        room.update(view);
        room.object.updateMatrixWorld(true);
        const face = new Vector3(file.start.at[0], 1.4, file.start.at[1]);
        const ray = new Raycaster(view, face.clone().sub(view).normalize());
        const hit = ray
          .intersectObject(room.object)
          .find((h) => visible(h.object) && h.distance < view.distanceTo(face));
        assert.ok(!hit, `${hit?.object.name} from ${view.toArray()}`);
      }
  });
}
function visible(o) {
  return !o || (o.visible && visible(o.parent));
}
