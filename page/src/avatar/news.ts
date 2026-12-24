// What her body tells her mind: how she stands, whenever that changes, and once for
// each figure and each room what there is. It is said in talk/standing.ts.
import type { PerspectiveCamera } from "three";
import type { VRM } from "@pixiv/three-vrm";
import { steady, type Frame } from "@xiaoke/body";
import { readStance, type LiveBody } from "@xiaoke/body/three-vrm";

/** News of her body, in words. */
export type News = {
  now?: string; // what it is doing now
  cannot?: string; // what it could not do
  noticed?: string; // what she would notice
  figure?: string; // what she has on her
  room?: string; // what is in the room
};
export type Told = (news: News) => void;

/** How she is at the moment. */
export type Moment = {
  readonly model: VRM;
  readonly live: LiveBody;
  readonly frame: Frame;
  readonly camera: PerspectiveCamera;
};

export type Stance = {
  /** How she stood at the last look, in words. */
  now(): string;
  /** Looks, if it is time to, and tells what is new. now is in milliseconds. */
  look(now: number, she: Moment): void;
  /** Another figure: everything is new. */
  afresh(): void;
};

/** Watches how she stands. where says in which part of the room a point is. */
export function createStance(
  told: Told,
  log: (line: string) => void,
  where: (x: number, z: number) => string | undefined,
): Stance {
  // It is worth a look a few times a second.
  let stance = "";
  let looked = 0;
  let news = steady();
  return {
    now: () => stance,
    look(now, { model, live, frame, camera }) {
      if (Math.abs(now - looked) < 250) return;
      looked = now;
      try {
        stance = readStance(model, live, frame, camera);
        const [x, z] = frame.ground;
        const place = where(x, z);
        if (place) stance = `在${place}，${stance}`;
      } catch (e) {
        log(`how she stands: ${e}`); // she moves all the same
        return;
      }
      const line = news(now / 1000, stance);
      if (line) told({ now: line });
    },
    afresh: () => void (news = steady()),
  };
}
