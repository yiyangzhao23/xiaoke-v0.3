// The player's hand on the picture: what a press, a drag and the wheel mean. A
// drag goes round her and up and down, the wheel comes nearer, a double click goes
// back to the first view. A loose thing is taken, and flies when it is let go:
// see reach.ts. With the right button a drag goes round her wherever it begins.

// How far that may go, and how it eases, is the view's own (view.ts in
// body/src/view).
export type Hand = {
  turn: (round: number, up: number) => void; // degrees
  approach: (by: number) => void;
  reset: () => void;
};
// The things that the hand can take, at a place in the window.
export type Reach = {
  under: (x: number, y: number) => boolean;
  take: (x: number, y: number) => void;
  lead: (x: number, y: number) => void;
  letGo: (path: Spot[]) => void; // as it went at last
};
export type Spot = { x: number; y: number; t: number }; // t in seconds

const perPixel = 0.35;
const still = 4; // pixels: less is a click

type Press = {
  id: number;
  path: Spot[]; // the last of it
  has: boolean; // it holds a thing
  drags: boolean; // it goes round her
};

/**
 * Gives the mouse on the picture its meaning. Only what begins there counts;
 * buttons and words lie above it.
 */
export function handOn(picture: HTMLElement, hand: Hand, reach: Reach): void {
  let press: Press | undefined;
  const show = (what: "" | "thing" | "holds" | "turns" = "") =>
    (picture.dataset.hand = what);
  const over = (e: PointerEvent) =>
    show(reach.under(e.clientX, e.clientY) ? "thing" : "");
  const spot = (e: PointerEvent): Spot => ({
    ...{ x: e.clientX, y: e.clientY },
    t: e.timeStamp / 1000,
  });
  picture.addEventListener("pointerdown", (e) => {
    if (press || (e.button && e.button !== 2) || !e.isPrimary) return;
    e.preventDefault(); // the player may go on writing
    const at = spot(e);
    const has = !e.button && reach.under(at.x, at.y);
    press = { id: e.pointerId, path: [at], has, drags: false };
    if (!has) return;
    picture.setPointerCapture(e.pointerId);
    reach.take(at.x, at.y);
    show("holds");
  });
  picture.addEventListener("pointermove", (e) => {
    if (!press) return void over(e);
    if (e.pointerId !== press.id) return;
    const at = spot(e);
    const from = press.path.at(-1)!;
    if (press.has) {
      press.path = [...press.path.filter((s) => at.t - s.t < 0.12), at];
      return reach.lead(at.x, at.y);
    }
    const [x, y] = [at.x - from.x, at.y - from.y];
    if (!press.drags) {
      if (Math.hypot(x, y) < still) return;
      press.drags = true;
      picture.setPointerCapture(e.pointerId);
      show("turns");
    }
    press.path = [at];
    hand.turn(-x * perPixel, y * perPixel);
  });
  const end = (e: PointerEvent, cut: boolean) => {
    if (e.pointerId !== press?.id) return;
    const { has, path } = press;
    press = undefined;
    // What it did in the last moment counts, and that it stopped, too.
    const now = spot(e);
    const last = [...path.filter((s) => now.t - s.t < 0.12), now];
    if (has) reach.letGo(cut ? [now] : last);
    if (cut) show();
    else over(e);
  };
  picture.addEventListener("pointerup", (e) => end(e, false));
  picture.addEventListener("pointercancel", (e) => end(e, true));
  picture.addEventListener("contextmenu", (e) => e.preventDefault());
  picture.addEventListener("dblclick", (e) => {
    if (!reach.under(e.clientX, e.clientY)) hand.reset();
  });
  picture.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const lines = e.deltaMode === 1 ? 16 : 1;
      const by = Math.max(-120, Math.min(120, e.deltaY));
      hand.approach(-0.0016 * lines * by);
    },
    { passive: false },
  );
}
