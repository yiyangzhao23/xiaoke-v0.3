// How she is now, and the steps of her last thought.
import type { Step } from "../program/index.ts";
import { lines, safe } from "./html.ts";
import type { Seen } from "./seen.ts";
import { failures, places } from "./words.ts";

const steps: Readonly<Record<string, string>> = {
  ...{ start: "开始", attention: "判断", chosen: "选了", answered: "答完" },
  ...{ call: "用工具", result: "工具回来", say: "说话", body: "动作" },
  ...{ looking: "看一眼", dropped: "换下", late: "判断来晚了", end: "结束" },
};
/** The view of her state. */
export function state({ now, step }: Seen): string {
  const last = step.filter((s) => s.thought === step.at(-1)?.thought);
  const said = (s: Step) =>
    [
      steps[s.step] ?? s.step,
      s.who && (places[s.who] ?? s.who),
      s.about && `${s.about} ${s.p?.toFixed(2)}${s.yes ? " ✓" : ""}`,
      s.took && `${(s.took / 1000).toFixed(1)} 秒`,
      s.failed && (failures[s.failed] ?? s.failed),
    ]
      .filter(Boolean)
      .join(" ");
  return `${lines(now.lines)}<h3>她最近一次想</h3><ol>${last
    .slice(-20)
    .map((s) => `<li>${safe(said(s))}</li>`)
    .join("")}</ol>`;
}
