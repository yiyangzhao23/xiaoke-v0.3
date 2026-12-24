// The computer's sound may stand still, and then nothing says how far she has
// come. After 3 s her words are left to be read and the turn goes on without a
// voice.
import type { Shared } from "../shared.ts";
import type { Turns } from "./turns.ts";

const often = 500; // ms between two looks
// Ticks are counted, not time: a busy page misses some.
const most = 6;

/** Looks after her sound from now on. */
export function watchSound({ send, output, seen }: Shared, turns: Turns): void {
  let clock = -1;
  let still = 0;
  setInterval(() => {
    const ctx = output.context();
    const now = ctx?.currentTime ?? -1;
    const t = turns.now();
    const speaks = t && !t.done && !t.silent && seen.state === "speaking";
    still = speaks && now === clock ? still + 1 : 0;
    clock = now;
    if (still) void ctx?.resume().catch(() => {});
    if (!t || still < most) return;
    seen.logs.push(`turn ${t.n}: no sound, ${ctx?.state ?? "no output"}`);
    turns.mute(t);
    send({ type: "silent", turn: t.n });
  }, often);
}
