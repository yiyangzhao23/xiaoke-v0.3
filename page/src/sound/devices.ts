// The microphones of this computer, by the names that the browser gives them. It
// opens none: see search.ts.

const roles = ["default", "communications"]; // other names for a real one

/** Everything that sound can come in by, also under a second name. */
export const inputs = async (): Promise<MediaDeviceInfo[]> =>
  (await navigator.mediaDevices.enumerateDevices()).filter(
    (d) => d.kind === "audioinput",
  );

/** Each of them once. */
export const real = (all: readonly MediaDeviceInfo[]): MediaDeviceInfo[] =>
  all.filter((d) => !roles.includes(d.deviceId));

/**
 * The one of that name; "" is none. By name, since a browser gives the same
 * device another id for every port that the program happens to get. Names are
 * known once one was open.
 */
export const named = (
  all: readonly MediaDeviceInfo[],
  name: string,
): MediaDeviceInfo | undefined =>
  name ? real(all).find((d) => d.label === name) : undefined;

/** The names to choose from. */
export const namesOf = (all: readonly MediaDeviceInfo[]): string[] =>
  [...new Set(real(all).map((d) => d.label))].filter(Boolean);

/**
 * A mark of the one that should be in use, as far as the browser says: the
 * player's choice, or the system's own. When it changes, it is time to look
 * again.
 */
export function markOf(
  all: readonly MediaDeviceInfo[],
  choice: string,
): string {
  const d = named(all, choice) ?? all.find((one) => one.deviceId === "default");
  return d
    ? `${d.groupId} ${d.label}`
    : all.map((one) => one.deviceId).join(" ");
}
