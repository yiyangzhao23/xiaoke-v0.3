// What she costs: by what it was for, and in sum.
import type { Request } from "../program/index.ts";
import { cells, dollars, lines, safe, share } from "./html.ts";
import type { Seen } from "./seen.ts";
import { places } from "./words.ts";

const total = (all: Request[], key: "in" | "cached" | "out" | "cost") =>
  all.reduce((sum, r) => sum + r[key], 0);

/** The view of all costs. */
export function money({ request, books }: Seen): string {
  const row = (name: string, all: Request[]) => {
    const guessed = all.some((r) => r.basis === "most") ? "≈" : "";
    return cells("td", [
      name,
      all.length,
      total(all, "in"),
      share(total(all, "cached"), total(all, "in")),
      total(all, "out"),
      guessed + dollars(total(all, "cost")),
    ]);
  };
  const by = [...new Set(request.map((r) => r.place))];
  const guesses = request.filter((r) => r.basis === "most");
  return `${lines([
    ["今天", books ? `${books.unsure ? "≈" : ""}${dollars(books.today)}` : "–"],
    ["这一小时", books ? dollars(books.hour) : "–"],
    ["打开这一页以后", dollars(total(request, "cost"))],
  ])}<table>${cells("th", ["", "次数", "读入", "缓存", "写出", "美元"])}${by
    .map((place) =>
      row(
        safe(places[place] ?? place),
        request.filter((r) => r.place === place),
      ),
    )
    .join("")}${row("合计", request)}</table>${
    guesses.length
      ? `<p>≈ 里有 ${guesses.length} 次是估的，共 ${dollars(total(guesses, "cost"))}：中途断开、服务没说花了多少，按最多可能花的记。</p>`
      : ""
  }<p>今天和这一小时是账本里的数，花费上限也按它算。声音按字数算，服务不报。</p>`;
}
