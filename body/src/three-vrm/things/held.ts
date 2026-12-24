// What is in her hands (items/belongings.ts), put where the frame says. A thing is
// made when she first gets it out, and kept; two of a kind are two objects.
import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Sprite,
  SpriteMaterial,
  type Texture,
} from "three";
import { belonging, belongings, type Held } from "../../items/index.ts";
import type { Part } from "../../room/index.ts";
import { createPage } from "./page.ts";
import { joined, softSpot } from "./parts.ts";

const { colors } = belongings;
const shine = 0.3; // how strong the light around something that glows is

export type HeldThings = {
  object: Group;
  /** What she has in her hands now; all else is out of sight. */
  show(all: readonly Held[]): void;
  dispose(): void;
};

/** Empty hands. */
export function createHeld(): HeldThings {
  const object = new Group();
  const lit = new MeshLambertMaterial({ vertexColors: true });
  const glows = new MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  let spot: Texture | undefined;

  // The light around a glowing part: over what is behind it, and larger than
  // the part.
  function shineOf(part: Part, high: number) {
    spot ??= softSpot();
    const halo = new Sprite(
      new SpriteMaterial({
        ...{ map: spot, color: colors[part.color], opacity: shine },
        ...{ blending: AdditiveBlending, depthWrite: false },
      }),
    );
    halo.scale.set(0.9 * high + 0.16, 0.9 * high + 0.16, 1);
    const [x, y, z] = part.at ?? [0, 0, 0];
    halo.position.set(x, y + high / 2, z);
    halo.raycast = () => {};
    return halo;
  }
  function make(id: string) {
    const { shape, page: its, name } = belonging(id);
    const own = new Group();
    own.name = name;
    for (const [parts, material] of [
      [shape.filter((p) => !p.glows), lit],
      [shape.filter((p) => p.glows), glows],
    ] as const)
      if (parts.length) own.add(new Mesh(joined(parts, colors), material));
    for (const part of shape)
      if (part.glows && "round" in part) own.add(shineOf(part, part.round[2]));
    const page = its && createPage(its);
    if (page) own.add(page.mesh);
    object.add(own);
    return { own, page };
  }
  const made = new Map<string, ReturnType<typeof make>[]>();
  const every = () => [...made.values()].flat();

  return {
    object,
    show(all: readonly Held[]) {
      for (const { own } of every()) own.visible = false;
      const used = new Map<string, number>(); // how many of a kind so far
      for (const { id, at, turn, page } of all) {
        const nth = used.get(id) ?? 0;
        used.set(id, nth + 1);
        const kind = made.get(id) ?? [];
        made.set(id, kind);
        const one = (kind[nth] ??= make(id));
        one.own.visible = true;
        one.own.position.set(...at);
        one.own.quaternion.set(...turn);
        one.page?.show(page);
      }
    },
    dispose() {
      object.removeFromParent();
      object.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
        if (o instanceof Sprite) o.material.dispose();
      });
      for (const { page } of every()) page?.dispose();
      for (const one of [lit, glows, spot]) one?.dispose();
    },
  };
}
