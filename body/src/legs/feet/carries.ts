// What carries her, now or at a later time, as the plan of her feet has it. Whoever
// holds her weight asks here (../weight/balance.ts).
import { clamp, ease, mix } from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import { sides, type Foot, type Spot } from "./plan.ts";

// For so long both feet are down when she goes from one to the other.
export const both = 0.1;

type Feet = Readonly<Record<Side, Foot>>;

// The last way of a foot that is done at that time, and the one after it.
function around({ keys }: Foot, t: number) {
  let i = keys.length - 1;
  while (i > 0 && keys[i].land > t) i--;
  return [keys[i], keys[i + 1]] as const;
}
function load(foot: Foot, t: number) {
  const [k, next] = around(foot, t);
  if (!k.carries || (next && !next.slides && t >= next.leave)) return 0;
  const came = k.slides ? 1 : clamp((t - k.land) / both, 0, 1);
  const goes = next && !next.slides ? clamp((next.leave - t) / both, 0, 1) : 1;
  return Math.max(0.01, Math.min(came, goes));
}
// How much of her each foot has at a time, 0 to 1 for each.
export const weights = (feet: Feet, t: number): Record<Side, number> => ({
  left: load(feet.left, t),
  right: load(feet.right, t),
});
// Where a foot is that is down at that time.
export function stood(foot: Foot, t: number): Spot {
  const [k, next] = around(foot, t);
  if (!next?.slides || t < next.leave) return k.to;
  const way = ease((t - next.leave) / (next.land - next.leave));
  return k.to.map((v, n) => mix(v, next.to[n], way));
}
// The times when nothing carries her, from a second ago on.
export function flights(
  feet: Feet,
  from: number,
): { up: number; down: number }[] {
  const [l, r] = sides.map((s) =>
    feet[s].keys.filter((k) => k.land > from - 1),
  );
  const out: { up: number; down: number }[] = [];
  for (const a of [...l, ...r])
    if (a.falls && !out.some((f) => Math.abs(f.up - a.leave) < 1e-3))
      out.push({ up: a.leave, down: a.land });
  return out.sort((a, b) => a.up - b.up);
}
