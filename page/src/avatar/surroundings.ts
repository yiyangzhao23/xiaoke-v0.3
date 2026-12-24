// The place around her while she is in it: the room or the stage as it is built,
// the loose things that fly about in it, and the spots that she throws on the
// floor. How a room is built is in place/room/.
import { Vector3, type Object3D, type PerspectiveCamera } from "three";
import type { VRM, VRMHumanBoneName } from "@pixiv/three-vrm";
import {
  createLooseThings,
  describeRoom,
  whereIn,
  type LooseThings,
} from "@xiaoke/body";
import {
  boxesOf,
  createRoom,
  places,
  type BuiltRoom,
  type Light,
  type RoomFile,
  type Under,
  type Vec,
} from "../place/index.ts";

// Where her joints are: things keep their distance from them.
const joints: readonly VRMHumanBoneName[] = [
  ...(["head", "hips", "leftHand", "rightHand"] as const),
  ...(["leftLowerLeg", "rightLowerLeg", "leftFoot", "rightFoot"] as const),
];
// What of her is near the floor and darkens it: how broad, and how much.
const shades = [
  { bone: "leftFoot", wide: 0.42, dark: 0.42 },
  { bone: "rightFoot", wide: 0.42, dark: 0.42 },
  { bone: "hips", wide: 1.1, dark: 0.5 },
] as const;

export type Surroundings = {
  /** The file of the place, her own copy. */
  file(): RoomFile | undefined;
  /** Another place, or none. It is there after the next build. */
  change(file?: RoomFile): void;
  /** Builds it anew. */
  build(): void;
  /** What there is to be seen of it, once it is built. */
  object(): Object3D | undefined;
  /** What is seen past it, for a style sheet. */
  around(): string;
  /** In words, for her: what is in it. */
  words(): string;
  /** In words, where in it a point of the floor is. */
  where(x: number, z: number): string | undefined;
  /** What can be taken in it. */
  loose(): LooseThings | undefined;
  /** Where her joints were at the last step. */
  hers(): Vec[];
  /** How she is, for its lamps. */
  light(to: Light): void;
  lit(): Light;
  /** Before each picture: moves it on to that time, in milliseconds. */
  step(vrm: VRM, camera: PerspectiveCamera, now: number): void;
};

/** What is around her. At first it is the stage, and not built yet. */
export function createSurroundings(): Surroundings {
  // Her own copy: things in it are moved.
  let file: RoomFile | undefined = structuredClone(places.stage);
  let built: { room: BuiltRoom; loose: LooseThings } | undefined;
  let hers: Vec[] = [];
  let light: Light = "rest";
  let before = 0;
  const under: readonly Under[] = shades.map(({ wide, dark }) => ({
    at: new Vector3(),
    wide,
    dark,
  }));

  return {
    file: () => file,
    change: (to) => void (file = structuredClone(to)),
    build() {
      built?.room.dispose();
      built = file && {
        room: createRoom(file),
        loose: createLooseThings(file, boxesOf(file)),
      };
      built?.room.light(light);
    },
    object: () => built?.room.object,
    around: () => built?.room.around ?? "",
    words: () => (file ? describeRoom(file) : ""),
    where: (x, z) => file && whereIn(file, x, z),
    loose: () => built?.loose,
    hers: () => hers,
    light(to) {
      light = to;
      built?.room.light(to);
    },
    lit: () => light,
    step({ humanoid }, camera, now) {
      if (!built) return;
      const { room, loose } = built;
      hers = joints.flatMap((name) => {
        const bone = humanoid.getRawBoneNode(name);
        return bone ? [bone.getWorldPosition(new Vector3()).toArray()] : [];
      });
      loose.step((now - before) / 1000, hers);
      before = now;
      for (const { id, at, turn, rests } of loose.places())
        if (!rests) room.put(id, at, turn);
      shades.forEach(({ bone }, i) =>
        humanoid.getRawBoneNode(bone)?.getWorldPosition(under[i].at),
      );
      room.update(camera.position, under, now / 1000);
    },
  };
}
