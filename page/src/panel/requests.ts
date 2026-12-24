// Every paid request, the newest first; pressed, it shows its details.
import type { Request } from "../program/index.ts";
import { clock, dollars, lines, safe, share } from "./html.ts";
import type { Seen } from "./seen.ts";
import { bases, failures, places } from "./words.ts";

// What her mind did around a request: why this model, and which tools after.
function around({ step }: Seen, r: Request): [string, string][] {
  const at = step.findIndex((s) => s.request === r.request);
  if (at < 0) return [];
  const { thought, who, host } = step[at];
  const own = step.filter((s) => s.thought === thought);
  const here = own.indexOf(step[at]);
  const why = own
    .slice(0, here)
    .filter((s) => s.step === "chosen" && s.who === who)
    .at(-1)?.why;
  const next = own.findIndex((s, i) => i > here && s.step === "answered");
  const tools = own
    .slice(here, next < 0 ? undefined : next)
    .filter((s) => s.step === "call")
    .map((s) => s.who);
  return [
    ["第几次想", String(thought)],
    ["为什么是它", why ?? "–"],
    ["用了工具", tools.join("、") || "没有"],
    ["在哪里跑", host || "–"],
  ];
}

/** The view of the last requests. */
export function requests(seen: Seen): string {
  const row = (r: Request) => {
    const guessed = r.basis === "most" ? "≈" : "";
    const line = `<button type="button" data-request="${r.request}"><span>${clock(r.began)}</span><span>${safe(places[r.place] ?? r.place)}</span><span>${(r.took / 1000).toFixed(1)} 秒</span><span>${share(r.cached, r.in)}</span><span>${guessed}${dollars(r.cost)}</span>${r.failed ? "<b>!</b>" : ""}</button>`;
    if (!seen.open.has(r.request)) return line;
    return (
      line +
      lines([
        ["模型", r.model],
        ["读入", `${r.in}，其中缓存 ${r.cached}`],
        ["写出", String(r.out)],
        ["花费", `${dollars(r.cost)}，${bases[r.basis]}`],
        ...around(seen, r),
        ...(r.failed
          ? ([["出错", failures[r.failed] ?? r.failed]] as [string, string][])
          : []),
      ])
    );
  };
  return `<div class="requests">${seen.request.slice(-100).reverse().map(row).join("") || "<p>还没有请求。</p>"}</div>`;
}
