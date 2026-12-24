// The safety shorts of the costume, on a simple figure made here.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
} from "three";
import { addSafetyShorts } from "../src/three-vrm/live/safety-shorts.ts";

const joints = { hips: 1, spine: 1.1, leftUpperLeg: 0.95, leftLowerLeg: 0.55 };
const names = Object.keys(joints);

// A strip of faces, one every five centimetres, each on the bone above it.
function figure(material) {
  const scene = new Group();
  const bones = names.map(() => new Bone());
  const [hips, spine, upper, lower] = bones;
  hips.add(spine, upper);
  upper.add(lower);
  hips.position.y = 1;
  spine.position.y = 0.1;
  upper.position.y = -0.05;
  lower.position.y = -0.4;
  scene.add(hips);
  scene.updateMatrixWorld(true);
  const heights = Array.from({ length: 20 }, (_, i) => 0.4 + i * 0.05);
  const on = (y) => (y > 1.1 ? 1 : y > 0.95 ? 0 : y > 0.55 ? 2 : 3);
  const each = (size, of) =>
    new Float32BufferAttribute(
      heights.flatMap((y) => [of(y), of(y), of(y)]).flat(),
      size,
    );
  const shape = new BufferGeometry();
  shape.setAttribute(
    "position",
    each(3, (y) => [0.1, y, 0]),
  );
  shape.setAttribute(
    "normal",
    each(3, () => [1, 0, 0]),
  );
  shape.setAttribute(
    "skinIndex",
    each(4, (y) => [on(y), 0, 0, 0]),
  );
  shape.setAttribute(
    "skinWeight",
    each(4, () => [1, 0, 0, 0]),
  );
  const mesh = new SkinnedMesh(
    shape,
    new MeshBasicMaterial({ name: material }),
  );
  scene.add(mesh);
  mesh.bind(new Skeleton(bones));
  const humanBones = Object.fromEntries(
    names.map((name, i) => [name, { node: bones[i] }]),
  );
  return { mesh, scene, vrm: { scene, humanoid: { humanBones } } };
}

test("the safety shorts reach from the waist to above the knee, and end with her body", () => {
  const { vrm, scene, mesh } = figure("Body_SKIN");
  const whole = mesh.geometry.getIndex();
  const added = addSafetyShorts(vrm);
  const [shorts] = scene.children.filter((o) => o.name === "shorts");
  const y = (i) => mesh.geometry.getAttribute("position").getY(i);
  const heights = [...shorts.geometry.getIndex().array].map(y);
  assert.ok(Math.max(...heights) > 1.04 && Math.max(...heights) < 1.1);
  assert.ok(Math.min(...heights) < 0.86 && Math.min(...heights) > 0.75);
  assert.equal(shorts.skeleton, mesh.skeleton, "they move with the same bones");
  const left = [...mesh.geometry.getIndex().array].map(y);
  assert.ok(
    !left.some((h) => h > 0.86 && h < 1.05),
    "what they cover is not drawn twice",
  );
  assert.ok(left.length, "but everywhere else");
  added.dispose();
  assert.equal(mesh.geometry.getIndex(), whole);
  assert.deepEqual(
    scene.children.filter((o) => o.name === "shorts"),
    [],
  );
});

test("a mesh of clothes gets none", () => {
  const { vrm, scene } = figure("裙摆");
  addSafetyShorts(vrm);
  assert.equal(scene.children.length, 2);
});
