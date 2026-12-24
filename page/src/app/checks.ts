// What the checks (checks/*.mjs) use of the page, as window.__xiaoke. The page
// itself uses none of it. A name that is changed here must be changed there.
import type { Body } from "../avatar/index.ts";
import type { Press, View } from "../screens/index.ts";
import type { App, Talk } from "./app.ts";

/** What a check can see and do. */
export type ForChecks = Readonly<{
  connected: boolean;
  loaded: boolean; // her model is there
  seen: Talk["seen"]; // what was said and done so far
  view(): View;
  press: Press;
  say(text: string): void;
  hold: Talk["hold"]; // speaks from saved sound
  release: Talk["release"];
  injectAudio(pcm: Int16Array, rate: number): Promise<number>; // both at once
  body(): Body | undefined;
  still(clock?: number): { png?: string; state: string; framing: number };
}>;

/** The app, for a check. */
export const forChecks = (app: App): ForChecks => ({
  get connected() {
    return app.talk.seen.connected;
  },
  get loaded() {
    return app.view.body;
  },
  seen: app.talk.seen,
  view: () => app.view,
  press: app.pressing.byName,
  say: (text) => app.talk.sendText(text),
  hold: app.talk.hold,
  release: app.talk.release,
  async injectAudio(pcm, rate) {
    const n = await app.talk.hold(pcm, rate);
    app.talk.release(n);
    return n;
  },
  body: () => app.her.body(),
  still(clock) {
    const body = app.her.body();
    if (!body) throw new Error("her body is not there");
    body.test.frame(true, clock);
    const canvas = document.querySelector<HTMLCanvasElement>(".stage canvas");
    return {
      png: canvas?.toDataURL("image/png").split(",")[1],
      state: app.talk.seen.state,
      framing: body.test.framing(),
    };
  },
});
