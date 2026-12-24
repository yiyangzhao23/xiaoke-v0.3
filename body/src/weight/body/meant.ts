// What of her she means to have on the floor: where every spot is to be, and how
// much each part is to rest there. One that she lifts or lets slide carries nothing.
// What the floor really carries is in forces/floor.ts.
import { add, clamp, turned, zero, type Vec } from "../../maths/index.ts";
import type { Aim } from "./aim.ts";
import type { Body } from "./body.ts";

export type Meant = {
  // Of every spot: its place, and how high its lower side is over the floor.
  readonly meant: { at: Vec; low: number }[];
  readonly lies: Float64Array; // how much a part is to rest on the floor, 0 to 1
  rests(aim: Aim, seconds: number): void; // works both out for a frame
  // Whether she glides: what she means to have on the floor moves over it, and none
  // of it carries her. In the air she does not glide.
  glides(): number;
  // She means nothing any more: whatever comes down may rest.
  letsGo(): void;
};

export function createMeant({ n, spots }: Body): Meant {
  const meant: Meant["meant"] = spots.map(() => ({ at: zero, low: 1 }));
  const lies = new Float64Array(n);
  return {
    ...{ meant, lies },
    rests(aim, seconds) {
      lies.fill(0);
      spots.forEach(({ part, at, r }, j) => {
        const m = meant[j];
        const p = add(aim.at[part], turned(aim.turn[part], at));
        const slides = Math.hypot(p[0] - m.at[0], p[2] - m.at[2]) / seconds;
        m.at = p;
        m.low = p[1] - r;
        lies[part] = Math.max(
          lies[part],
          clamp(1 - m.low / 0.01, 0, 1) * clamp(1.5 - slides / 0.1, 0, 1),
        );
      });
    },
    glides: () =>
      meant.some((m) => m.low < 0.005) ? 1 - Math.max(...lies) : 0,
    letsGo() {
      lies.fill(1);
      for (const m of meant) m.low = Math.max(0, m.low);
    },
  };
}
