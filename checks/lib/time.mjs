// Waiting: for some time, or for something to become true.
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(fn, ms = 20000) {
  for (const end = Date.now() + ms; ; await wait(50)) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error("timeout: " + fn);
  }
}
