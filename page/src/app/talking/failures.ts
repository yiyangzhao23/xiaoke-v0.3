// A turn that failed: which notice says so to the player.
import type { Ended } from "../../talk/index.ts";
import type { App } from "../app.ts";

/** Shows why there is no answer. The kinds are those of internal/wire. */
export async function showFailure(
  app: App,
  { kind, model }: NonNullable<Ended["failed"]>,
  heard?: string,
): Promise<void> {
  if (heard && (await app.local.reply(heard))) return;
  app.local.offline();
  const { notices, settings, key } = app;
  switch (kind) {
    case "noKey":
      if (settings.status.state === "present") notices.show("signedOut");
      else key.signOut();
      return;
    case "auth":
      return notices.show("signedOut");
    case "money":
      return notices.show("noMoney");
    case "budget":
      return void settings.capped();
    case "model":
      return key.refused(model, "allRefused");
    case "network":
      return notices.show("offline");
    case "timeout":
      return notices.show("slow");
    case "earNone":
      app.microphone.canHear(false);
      settings.show();
      return notices.show("earNone");
    case "earWait":
      return void app.arrival.files();
    default:
      return notices.show("busy");
  }
}
