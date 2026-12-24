// Small pieces of HTML. Whatever was not written by us (names, what was said,
// what a model answers) must go through `esc` before it stands in HTML.
import type { PressName, SetName } from "./presses.ts";

const marks: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
/** Any text, safe in HTML and between the quotes of an attribute. */
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => marks[c]);

/** The attribute that makes an element something to press. */
export const presses = (what: PressName): string => `data-press="${what}"`;
/** The attribute of a form, by what its button does. */
export const submits = (what: PressName): string => `data-submit="${what}"`;
/** The attribute of a field in the settings, by what it chooses. */
export const sets = (what: SetName): string => `data-set="${what}"`;

/** How a button looks: see styles/buttons.css. */
export type Look = "main" | "quiet" | "soft" | "link" | "stop" | "past";
/** A button. The label is HTML. */
export const button = (what: PressName, label: string, look: Look): string =>
  `<button type="button" ${presses(what)} class="${look}">${label}</button>`;
/** Things side by side. */
export const row = (...what: readonly string[]): string =>
  `<div class="row">${what.join("")}</div>`;
/** The title of a screen. It can take the focus when the screen is new. */
export const h1 = (s: string): string => `<h1 tabindex="-1">${s}</h1>`;

/** One of several, as buttons side by side; each option is [value, label]. */
export const choice = (
  name: SetName,
  value: string,
  options: readonly (readonly [string, string])[],
): string =>
  `<div class="choice" role="radiogroup">${options.map(([v, label]) => `<label><input type="radio" name="${name}" ${sets(name)} value="${esc(v)}" ${v === value ? "checked" : ""}><span>${esc(label)}</span></label>`).join("")}</div>`;
