// Safety shorts, a part of the costume, in a dark colour that goes with it: added
// to a model that has none of its own. They have the form of the model's body
// there and move with its bones. The model's file stays as it is.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  MeshLambertMaterial,
  SkinnedMesh,
  Vector3,
} from "three";
import type { VRM, VRMHumanBoneName } from "@pixiv/three-vrm";
import { isSkin } from "../../wears/index.ts";
import { humanOf, strongest, type Human } from "../human.ts";

const dark = 0x1d1e26;
const thick = 0.0025; // metres
// How long their legs are, as a part of the way from hip to knee.
const reach = 0.35;
const under = 0.01; // so far the body goes on under them at either end, in metres
const covers = /^(hips|spine|(left|right)UpperLeg)$/;

/** Puts them on the model, until dispose. */
export function addSafetyShorts(vrm: VRM): { dispose(): void } {
  const human = humanOf(vrm);
  const meshes: SkinnedMesh[] = [];
  vrm.scene.traverse((node) => {
    if (node instanceof SkinnedMesh && isSkin([[node.material].flat()[0].name]))
      meshes.push(node);
  });
  const worn = meshes.flatMap((mesh) => shortsOn(mesh, vrm, human) ?? []);
  for (const { mesh, shorts, rest } of worn) {
    vrm.scene.add(shorts);
    mesh.geometry.setIndex(rest);
  }
  return {
    dispose() {
      for (const { mesh, shorts, whole } of worn) {
        mesh.geometry.setIndex(whole);
        shorts.removeFromParent();
        shorts.material.dispose();
      }
    },
  };
}

// The shorts for one mesh of the body, on the same bones, and the faces of that
// mesh that are still drawn: what the shorts cover is left out, so that the two
// never show through each other.
function shortsOn(mesh: SkinnedMesh, vrm: VRM, human: Human) {
  const { geometry, skeleton, bindMatrix } = mesh;
  const at = new Vector3();
  // How high a joint was when the mesh was laid on its bones.
  const height = (name: VRMHumanBoneName) => {
    const node = vrm.humanoid.humanBones[name]?.node;
    const number = skeleton.bones.findIndex((bone) => bone === node);
    const inverse = skeleton.boneInverses[number];
    return inverse && at.setFromMatrixPosition(inverse.clone().invert()).y;
  };
  const waist = height("spine");
  const hip = height("leftUpperLeg");
  const knee = height("leftLowerLeg");
  if (waist === undefined || hip === undefined || knee === undefined) return;
  const hem = hip - reach * (hip - knee);

  const position = geometry.getAttribute("position");
  const bones = geometry.getAttribute("skinIndex");
  const weights = geometry.getAttribute("skinWeight");
  const parts = skeleton.bones.map((bone) => human.holder(bone)?.name ?? "");
  const covered = (i: number, less = 0) => {
    const part = parts[bones.getComponent(i, strongest(weights, i))];
    const { y } = at.fromBufferAttribute(position, i).applyMatrix4(bindMatrix);
    return covers.test(part) && y > hem + less && y < waist - less;
  };
  const whole = geometry.getIndex();
  const [on, off]: [number[], number[]] = [[], []];
  for (let i = 0; i < (whole ?? position).count; i += 3) {
    const face = [i, i + 1, i + 2].map((k) => whole?.getX(k) ?? k);
    if (face.some((k) => covered(k))) on.push(...face);
    if (!face.every((k) => covered(k, under))) off.push(...face);
  }
  if (!on.length) return;

  const cloth = new BufferGeometry();
  for (const name of ["position", "normal", "skinIndex", "skinWeight"])
    cloth.setAttribute(name, geometry.getAttribute(name));
  cloth.setIndex(faces(on));
  const shorts = new SkinnedMesh(cloth, material(waist, hem));
  shorts.name = "shorts";
  shorts.frustumCulled = false;
  shorts.bind(skeleton, bindMatrix);
  return { mesh, shorts, whole, rest: faces(off) };
}
const faces = (corners: number[]) =>
  new BufferAttribute(new Uint32Array(corners), 1);

// As far off the body as they are thick, and even at the waist and the hem.
function material(waist: number, hem: number) {
  const cloth = new MeshLambertMaterial({
    name: "shorts",
    color: dark,
    side: DoubleSide,
  });
  cloth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      thick: { value: thick },
      ends: { value: [hem, waist] },
    });
    const own =
      "varying float height;\nuniform float thick;\nuniform vec2 ends;";
    const after = (code: string, chunk: string, more: string) =>
      code.replace(`#include <${chunk}>`, `#include <${chunk}>\n${more}`);
    shader.vertexShader = after(
      after(shader.vertexShader, "common", own),
      "begin_vertex",
      "transformed += thick * normal;\nheight = (bindMatrix * vec4(position, 1.0)).y;",
    );
    shader.fragmentShader = after(
      after(shader.fragmentShader, "common", own),
      "clipping_planes_fragment",
      "if (height < ends.x || height > ends.y) discard;",
    );
  };
  return cloth;
}
