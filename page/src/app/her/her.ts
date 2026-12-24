// Her body on the page: when it appears, which figure it has, in which place it
// stands. How it moves is in page/src/avatar.
import { type Body, createBody } from "../../avatar/index.ts";
import { type Light, type Place, places } from "../../place/index.ts";
import { putAvatar } from "../../program/index.ts";
import type { View } from "../../screens/index.ts";
import type { App } from "../app.ts";
import type { Fixes, Presses } from "../tables.ts";

/** Her body, for the other parts. */
export type Her = Readonly<{
  body(): Body | undefined;
  appear(): void; // makes the body; fails where nothing can be drawn
  dress(): Promise<void>; // gives it the figure that the program has
  goTo(place: Place): void;
  follow(view: View): void; // is drawn less, or not, by what is shown
  stand(near: boolean): void;
  words(high: number): void; // so high her words stand over her
  light(light: Light): void;
  presses: Presses<"avatar-file">;
  fixes: Fixes<"avatarFile">;
}>;

/** Makes this part of the app. */
export function createHer(app: App): Her {
  let body: Body | undefined;
  let place: Place = "stage";
  // Her whole figure, and beside a game, where there is little room, closer.
  const stand = (near: boolean) => void body?.stand(near ? 0.8 : 0);
  const file = () =>
    app.root.querySelector<HTMLInputElement>("input[type=file]");
  // Whether she wears it: not when another one came after it.
  async function load(figure: Promise<ArrayBuffer>): Promise<boolean> {
    if (!body) throw new Error("her body is not there");
    return body.load(figure);
  }

  // Another model, from a file of the player's.
  async function wear() {
    const chosen = file()?.files?.[0];
    if (!chosen) return;
    try {
      await load(chosen.arrayBuffer());
    } catch {
      app.change({ screen: "home" });
      return app.notices.show("avatarFile");
    }
    const kept = await putAvatar(chosen);
    await app.settings.read();
    if (!kept.ok) app.notices.show("diskFull");
  }

  return {
    body: () => body,
    appear() {
      const { stage } = app.ui;
      const { seen, told } = app.talk;
      body = createBody(stage, (line) => seen.logs.push(line), told);
      stage
        .querySelector("canvas")
        ?.addEventListener("webglcontextlost", () =>
          app.connection.block("graphics"),
        );
      stand(app.root.dataset.near === "yes");
    },
    async dress() {
      try {
        const got = await load(
          fetch("/avatar.vrm").then((r) => {
            if (!r.ok) throw new Error("no model");
            return r.arrayBuffer();
          }),
        );
        if (got) app.change({ body: true });
      } catch (e) {
        console.warn(e);
        app.notices.show("avatarFile");
      }
    },
    goTo(to) {
      if (!body || to === place) return;
      place = to;
      body.room(places[place]);
    },
    follow(view) {
      body?.playing(!!view.playing);
      body?.cover(view.screen === "settings" || view.screen === "blocked");
    },
    stand,
    words: (high) => void body?.words(high),
    light: (light) => void body?.light(light),
    presses: { "avatar-file": () => void wear() },
    fixes: { avatarFile: () => file()?.click() },
  };
}
