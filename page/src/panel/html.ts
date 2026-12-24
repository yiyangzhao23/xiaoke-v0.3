// Small pieces of HTML and numbers for the views of the panel.

/** Any text, safe in HTML. */
export const safe = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** A small sum. */
export const dollars = (v: number): string => `$${v.toFixed(5)}`;
/** A part of all, in percent. */
export const share = (part: number, all: number): string =>
  all ? `${Math.round((100 * part) / all)}%` : "–";
/** The time of day. */
export const clock = (at: number): string =>
  new Date(at).toLocaleTimeString("zh-CN", { hour12: false });
/** A row of a table; the cells are HTML. */
export const cells = (
  tag: "td" | "th",
  all: readonly (string | number)[],
): string => `<tr>${all.map((v) => `<${tag}>${v}</${tag}>`).join("")}</tr>`;
/** Lines of a name and a value; both are plain text. */
export const lines = (all: readonly (readonly [string, string])[]): string =>
  `<dl>${all.map(([k, v]) => `<dt>${safe(k)}</dt><dd>${safe(v)}</dd>`).join("")}</dl>`;
