// Services of the player's own in place of ours: what stands in the form at the
// end of the settings (screens/sheets/services.ts), and trying it.
import {
  type FilledSlot,
  type Slot,
  type SlotName,
  putSlots,
} from "../../program/index.ts";
import {
  services as texts,
  servicesFail,
  servicesFailOther,
} from "../../texts/index.ts";
import type { App } from "../app.ts";
import type { Presses, Sets } from "../tables.ts";

/** The player's own services. */
export type Services = Readonly<{
  presses: Presses<"advanced">;
  sets: Sets<`slot-${SlotName}`>;
}>;

type Each<T> = Record<SlotName, T>;
const each = <T>(of: (id: SlotName) => T): Each<T> => ({
  chat: of("chat"),
  hear: of("hear"),
  voice: of("voice"),
  judge: of("judge"),
});

/** Makes this part of the app. */
export function createServices(app: App): Services {
  const field = (name: string) =>
    app.root.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value.trim();
  // What stands in the form, without the keys.
  const typed = (): Each<Slot> =>
    each((id) => {
      const now = app.view.settings.slots[id];
      return {
        own: now.own,
        address: field(`${id}-address`) ?? now.address,
        model: field(`${id}-model`) ?? now.model,
        speaker: field(`${id}-speaker`) ?? now.speaker,
      };
    });

  async function tryAll() {
    const slots = typed();
    const filled = each<FilledSlot>((id) => ({
      ...slots[id],
      key: field(`${id}-key`) ?? "",
    }));
    app.change({
      advancedOpen: true,
      advanced: texts.trying,
      settings: { ...app.view.settings, slots },
    });
    const came = await putSlots(filled);
    if (came.ok) {
      await app.settings.read();
      return app.change({
        advanced: came.forgets ? texts.savedNotKey : texts.saved,
      });
    }
    const { role, why = "" } = came;
    app.change({
      advanced: texts.failed(
        role ? texts.names[role] : "",
        servicesFail[why] ?? servicesFailOther,
      ),
    });
  }
  // Ours, or the player's own: then there are fields to fill in.
  const choose = (id: SlotName) => (value: string) => {
    const slots = typed();
    slots[id].own = value === "own";
    app.change({
      advancedOpen: true,
      advanced: undefined,
      settings: { ...app.view.settings, slots },
    });
  };

  return {
    presses: { advanced: () => void tryAll() },
    sets: {
      "slot-chat": choose("chat"),
      "slot-hear": choose("hear"),
      "slot-voice": choose("voice"),
      "slot-judge": choose("judge"),
    },
  };
}
