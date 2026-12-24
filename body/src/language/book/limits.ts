// Whatever number is written, her body stays a body: numbers become a posture, a
// movement or a manner here, within the limits of score.json.
import { clamp } from "../../maths/index.ts";
import type { Feel, Move } from "../../score/index.ts";
import { number } from "../text/index.ts";
import { limits } from "./data.ts";
import type { Limited } from "./kinds.ts";

export { limits };
export const bodyLimits = limits.body;
// The same numbers, none further than that part of her goes.
export const bounded = <T extends Record<string, unknown>>(
  all: T,
  of: Limited,
): T =>
  Object.fromEntries(
    Object.entries(all).map(([name, v]) => {
      const [low, high] = limits[of][name] ?? [];
      return [name, low === undefined ? v : clamp(v as number, low, high)];
    }),
  ) as T;

const knobNames = ["speed", "size", "soft", "life"] as const;
// The numbers of a manner; what is not there stays as it is.
export function knobs(value: Record<string, unknown>): Partial<Feel> {
  const out: Partial<Feel> = {};
  for (const name of knobNames) {
    const n = number(value[name]);
    if (n !== undefined) out[name] = clamp(n, 0.2, 3);
  }
  return out;
}

// What a movement or a posture can change of her.
export const parts = [
  ...["side", "wrist", "bend", "twist", "curl", "x", "y", "z", "in"], // a hand
  ...["turn", "up", "tilt", "poke"], // the head
  ...["lean", "shoulders", "chest", "hips", "rise", "apart", "lift"], // the body
];
// Those that change sign on her other side.
export const sideways: ReadonlySet<string> = new Set([
  ...["turn", "tilt", "side", "hips", "lift"],
]);

// The faster it goes, the less far: this many times its reach in a second.
const fastest = { body: 0.5, head: 3, hand: 2.5, go: 1 };
// A movement from its numbers: `amount` makes it larger, `count` says how often.
export function moveOf(
  entry: Record<string, unknown>,
  of: Limited,
  amount = 1,
  count?: number,
): Move {
  const move: Move = {
    rate: clamp(number(entry.rate) ?? 1.6, 0.1, 9),
    times: clamp(count ?? number(entry.times) ?? 2, 0.5, 40),
    pulse: !!entry.pulse,
    ripple: number(entry.ripple) ?? 0,
    parts: {},
    meets: entry.at === "hand" || undefined,
  };
  for (const name of parts) {
    const [far, late] = [entry[name]].flat();
    const n = number(far);
    const [low, high] = limits[of][name] ?? [];
    if (!n || low === undefined) continue;
    const most = Math.min(1, fastest[of] / move.rate);
    move.parts[name] = [
      clamp(n * amount, low * most, high * most),
      clamp(number(late) ?? 0, -1, 1),
    ];
  }
  return move;
}
