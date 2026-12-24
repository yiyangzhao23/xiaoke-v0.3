// The last lines of the program's log and of the page's.
import { clock, safe } from "./html.ts";
import type { Seen } from "./seen.ts";

/** The view of both logs. */
export function logs({ log, now }: Seen): string {
  const all = (name: string, list: string[]) =>
    `<h3>${name}</h3><pre>${safe(list.slice(-60).join("\n")) || "–"}</pre>`;
  return (
    all(
      "程序",
      log.map((l) => `${clock(l.at)} ${l.text}`),
    ) + all("网页", now.logs)
  );
}
