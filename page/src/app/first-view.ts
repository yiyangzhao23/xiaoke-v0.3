// The View before anything is known: what stands here is seen for a moment
// only, until the program has told the settings.
import type { View } from "../screens/index.ts";
import { usual } from "../texts/index.ts";

const ours = { own: false, address: "", model: "" };
/** What the page begins with. */
export const firstView: View = {
  screen: "home",
  body: false,
  doing: "rest",
  lines: [],
  mode: "offline",
  local: false,
  settings: {
    chatty: "normal",
    voice: "",
    voices: [],
    learns: false,
    volume: 80,
    microphone: "",
    place: "stage",
    mic: true,
    talk: "hold",
    hourCap: 1,
    spentToday: 0,
    spentHour: 0,
    account: "",
    avatar: usual.title,
    slots: { chat: ours, hear: ours, voice: ours, judge: ours },
  },
};
