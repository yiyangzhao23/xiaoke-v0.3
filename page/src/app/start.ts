// Starts the page: makes the app, gets the settings, connects, and lets her
// arrive. What goes wrong here takes the whole window: see
// troubles/connection.ts.
import { App } from "./app.ts";
import { forChecks } from "./checks.ts";
import { openDeveloperPanel } from "./developer.ts";

/** Fills this element with the page and begins. */
export async function start(root: HTMLElement): Promise<void> {
  const app = new App(root);
  Object.assign(window, { __xiaoke: forChecks(app) });
  addEventListener("online", () => {
    if (app.view.notice === "offline") app.notices.fix("offline");
  });
  // Before she connects, so that no request is missed.
  if (new URLSearchParams(location.search).has("debug"))
    await openDeveloperPanel(app);
  await begin(app);
}

async function begin(app: App): Promise<void> {
  const { block } = app.connection;
  if (
    !/Chrome\//.test(navigator.userAgent) ||
    !navigator.mediaDevices?.getDisplayMedia
  )
    return block("browser");
  try {
    app.her.appear();
  } catch {
    return block("graphics");
  }
  await app.microphone.askBrowser();
  try {
    await app.settings.read();
    // Her last page may still be saying goodbye, as after a reload.
    for (let i = 0; app.settings.status.busy && i < 8; i++) {
      await new Promise((r) => setTimeout(r, 200));
      await app.settings.read();
    }
  } catch {
    return block("gone");
  }
  if (app.settings.status.busy) return block("twice");
  app.talk.connect();
  const files = await app.arrival.files();
  if (app.view.screen === "meet" || !files) return;
  app.arrival.arrive();
  await app.her.dress();
}
