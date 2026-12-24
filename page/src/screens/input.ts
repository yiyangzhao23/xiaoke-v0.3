// What the player does on the page, with the mouse, the keyboard or by pasting,
// becomes a press with a name: see presses.ts. What a press does is in app.
import type { Press, PressName, SetName } from "./presses.ts";
import { talking } from "./status.ts";
import type { View } from "./view.ts";

/** The parts of the page that are more than something to click. */
export type Fields = Readonly<{
  talk: HTMLButtonElement; // the button to talk with, at the foot
  text: HTMLInputElement; // the field to write to her
  sheet: HTMLElement; // where the field for the key may stand
}>;

type Report = (what: PressName | `set-${SetName}`, value?: string) => void;

/** Listens to all of it. `typing`: the player is writing to her just now. */
export function listen(
  root: HTMLElement,
  { talk, text, sheet }: Fields,
  report: Press,
  view: () => View,
): { typing: () => boolean } {
  const press: Report = report;
  buttons(root, report);
  pasting(sheet, press);
  holding(root, talk, press, view);
  return { typing: writing(text) };
}

// Everything with a name in the HTML: buttons, choices, files and forms.
function buttons(root: HTMLElement, report: Press) {
  root.addEventListener("click", ({ target }) => {
    if (!(target instanceof Element)) return;
    const { press, value } =
      target.closest<HTMLElement>("[data-press]")?.dataset ?? {};
    if (press) report(press, value);
  });
  root.addEventListener("change", ({ target }) => {
    if (
      !(target instanceof HTMLInputElement) &&
      !(target instanceof HTMLSelectElement)
    )
      return;
    if (target.dataset.set) report(`set-${target.dataset.set}`, target.value);
    if (target instanceof HTMLInputElement && target.type === "file")
      report("avatar-file", target.files?.[0]?.name);
  });
  root.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    // The form of the services has no field while all four are ours.
    const input = form.querySelector("input");
    const value = input?.value.trim();
    if (form.matches(".type")) {
      if (value) report("send", value);
      if (input) input.value = "";
    } else if (form.dataset.submit) report(form.dataset.submit, value);
  });
}

// A key pasted into the first screen needs no other press, wherever the cursor
// is. It may stand in the middle of the message that it came in.
function pasting(sheet: HTMLElement, press: Report) {
  addEventListener("paste", (e) => {
    const input = sheet.querySelector<HTMLInputElement>(
      "[data-submit=key] input",
    );
    const key = /sk-or-[\w-]{20,}/.exec(e.clipboardData?.getData("text") ?? "");
    if (!input || !key) return;
    e.preventDefault();
    input.value = key[0];
    press("key", key[0]);
  });
}

// The button to talk with: held with the mouse or the space bar, or, when she
// listens by herself or cannot listen, tapped.
function holding(
  root: HTMLElement,
  talk: HTMLElement,
  press: Report,
  view: () => View,
) {
  let held = false;
  const hold = (on: boolean) => {
    if (on === held) return;
    held = on;
    press(on ? "talk-start" : "talk-end");
  };
  const onlyTapped = () =>
    view().screen === "home" && talking(view()) !== "hold";
  const tapped = () => {
    if (talking(view()) === "auto") press("listen-toggle");
    else if (talking(view()) === "none") press("mic-offer");
  };
  const buttonOf = ({ target }: Event) =>
    target instanceof Element && target.closest("[data-hold]");

  root.addEventListener("pointerdown", (e) => {
    const b = buttonOf(e);
    if (!b || e.button || onlyTapped()) return;
    b.setPointerCapture(e.pointerId);
    hold(true);
  });
  for (const end of ["pointerup", "pointercancel"])
    addEventListener(end, () => hold(false));
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") press("escape");
    if (e.key !== " " || e.repeat || !buttonOf(e)) return;
    e.preventDefault();
    if (onlyTapped()) tapped();
    else hold(true);
  });
  root.addEventListener("keyup", (e) => {
    if (e.key === " ") hold(false);
  });
  talk.addEventListener("click", (e) => {
    if (e.detail) tapped(); // the keyboard is handled above
  });
  addEventListener("blur", () => hold(false));
}

// While the player writes to her she does not start talking. A draft left
// alone stops counting after a while.
function writing(text: HTMLInputElement): () => boolean {
  let lastKey = -Infinity;
  text.addEventListener("input", () => (lastKey = performance.now()));
  return () =>
    performance.now() - lastKey <
    (text.value && document.activeElement === text ? 20_000 : 2_000);
}
