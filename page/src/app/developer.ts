// Opens the developer's panel and tells it how she and the page are now. The
// panel itself is in page/src/panel and is loaded only here.
import type { Now } from "../panel/index.ts";
import { statusOf, talking } from "../screens/index.ts";
import type { App } from "./app.ts";

const ways = { hold: "按住说", auto: "自动听", none: "只打字" };
const plays = { watching: "在看", paused: "暂停", held: "共享着，没在看" };
const much = { quiet: "少", normal: "平常", chatty: "多" };

/** Loads and opens the panel. Without it the page works all the same. */
export async function openDeveloperPanel(app: App): Promise<void> {
  try {
    const { openPanel } = await import("../panel/index.ts");
    openPanel(app.talk.debug, () => now(app));
  } catch (e) {
    console.warn("the panel:", e);
  }
}

function now({ view, her, talk }: App): Now {
  const body = her.body();
  const { whole, apart, means, weighs } = body?.spent() ?? {};
  const ms = (v = 0) => `${v.toFixed(1)} 毫秒`;
  return {
    lines: [
      ["她在", statusOf(view)],
      ["怎么说话", ways[talking(view)]],
      ["游戏窗口", view.playing ? plays[view.playing] : "没有"],
      ["摄像头", view.camera ? "开着" : "关着"],
      ["话多吗", much[view.settings.chatty]],
      ["每小时上限", `$${view.settings.hourCap.toFixed(2)}`],
      ["姿势", body?.stance() || "–"],
      ["隔多久一帧", ms(apart)],
      ["算一帧要", ms(whole)],
      ["　想做的动作", ms(means)],
      ["　重量", ms(weighs)],
      ["　画和其余", ms((whole ?? 0) - (means ?? 0) - (weighs ?? 0))],
    ],
    logs: [...talk.seen.logs, ...talk.seen.errors],
  };
}
