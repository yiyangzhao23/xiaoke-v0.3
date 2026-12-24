// Finds a microphone that gives sound: the one that was asked for, and if nothing
// comes from it, another. It is only tried here; microphone.ts puts it in use.
import { inputs, named, real } from "./devices.ts";
import {
  closeLine,
  delivers,
  openLine,
  type Line,
  type LineEvents,
} from "./line.ts";

// For the first sound of one just opened. A good one may need its time; one
// that says it is mute gets less.
const patience = 3000,
  patienceMuted = 1000,
  // A room is never quite silent: one just opened that gives nothing but zeros
  // for so long is left for another that gives more, if there is one.
  zerosAtFirst = 500;

/** What counts as sound. */
export type Enough = {
  // Zeros are enough from one that is known for them, unless the player has just
  // spoken in vain.
  readonly zerosToo: boolean;
  readonly quietByNature: ReadonlySet<string>; // those known for them, by id
};

/** Waits until it gives a sound. Says whether one came. */
async function comes(
  l: Line,
  { zerosToo, quietByNature }: Enough,
): Promise<boolean> {
  while (
    performance.now() - l.openedAt <
    (l.mutedAt ? patienceMuted : patience)
  ) {
    if (delivers(l)) {
      if (l.soundAt || (zerosToo && quietByNature.has(l.id))) return true;
      if (zerosToo && performance.now() - l.firstAt > zerosAtFirst)
        return false;
    }
    await new Promise((r) => setTimeout(r, 40));
  }
  return false;
}

/**
 * Opens the one the player chose, if it is there, and else the system's own, by
 * that name: without one, a browser may take the first of its list, which can be
 * a virtual device that never gives a sound.
 */
export async function openAsked(
  c: AudioContext,
  choice: () => string,
  on: LineEvents,
): Promise<Line> {
  const before = named(await inputs(), choice());
  if (before) return openLine(c, { exact: before.deviceId }, on);
  const l = await openLine(c, "default", on);
  const now = named(await inputs(), choice());
  if (!now || now.deviceId === l.id) return l;
  closeLine(l);
  return openLine(c, { exact: now.deviceId }, on);
}

/** The first one if it gives sound, or else another that does; it stays open. */
export async function giving(
  c: AudioContext,
  first: Line,
  enough: Enough,
  on: LineEvents,
): Promise<Line | undefined> {
  if (await comes(first, enough)) return first;
  for (const d of real(await inputs())) {
    // The computer's own has two entries, not always with the same group.
    if (d.deviceId === first.id || (d.label && first.name.endsWith(d.label)))
      continue;
    const l = await openLine(c, { exact: d.deviceId }, on).catch(() => null);
    if (l && (await comes(l, enough))) return l;
    closeLine(l ?? undefined);
    if (await comes(first, enough)) return first; // it only needed longer
  }
  return undefined;
}
