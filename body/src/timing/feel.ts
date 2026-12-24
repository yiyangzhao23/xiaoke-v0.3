// How a movement feels: its speed, size, softness and liveliness, and what comes of
// it when two feelings lie on each other.
import { clamp } from "../maths/index.ts";
import type { Feel } from "../score/index.ts";

// Neither quick nor slow, neither large nor small.
export const even: Feel = { speed: 1, size: 1, soft: 1, life: 1 };
// One feeling on top of another, within what still looks like her.
export const under = (a: Feel, b: Partial<Feel>): Feel => ({
  speed: clamp(a.speed * (b.speed ?? 1), 0.3, 3),
  size: clamp(a.size * (b.size ?? 1), 0.3, 1.8),
  soft: clamp(a.soft * (b.soft ?? 1), 0.1, 3),
  life: clamp(a.life * (b.life ?? 1), 0, 3),
});
