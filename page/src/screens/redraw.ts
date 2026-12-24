// Puts new HTML into a part of the page without the player noticing more than
// the change: the focus, the place of the page and a key being typed stay.

/** Replaces the inside of a part, and says whether anything changed. */
export type Put = (part: HTMLElement, html: string) => boolean;

/**
 * Gives `put` for these parts of the page. `again` draws everything once more:
 * what could not be drawn under a pressed button is drawn then.
 */
export function createPut(
  root: HTMLElement,
  parts: readonly HTMLElement[],
  again: () => void,
): Put {
  const drawn = new Map<HTMLElement, string>();
  // The part under a pressed mouse button. It is redrawn after the click, or
  // what is pressed would be gone before the click reached it.
  let pressed: HTMLElement | undefined;
  root.addEventListener("pointerdown", ({ target }) => {
    if (!(target instanceof Element)) return;
    if (target.closest("[data-press], [data-set], label"))
      pressed = parts.find((p) => p.contains(target));
  });
  const letGo = () => {
    if (!pressed) return;
    setTimeout(() => {
      pressed = undefined;
      again();
    });
  };
  addEventListener("pointerup", letGo);
  addEventListener("pointercancel", letGo);

  // Only a part whose content changed is replaced, so focus and the screen
  // reader are left alone.
  return (part, html) => {
    if (drawn.get(part) === html || part === pressed) return false;
    drawn.set(part, html);
    replace(part, html);
    return true;
  };
}

function replace(part: HTMLElement, html: string) {
  // Keep the place: the same control stays focused, the page stays scrolled.
  const focus = document.activeElement;
  const at = focus instanceof HTMLElement && part.contains(focus) && focus;
  const was = at ? { ...at.dataset } : {};
  const scroll = part.firstElementChild?.scrollTop ?? 0;
  // A key being typed is nowhere but in its field.
  const secrets = [...part.querySelectorAll<HTMLInputElement>(".secret")].map(
    (i) => [i.name, i.value],
  );
  part.innerHTML = html;
  for (const [name, value] of secrets) {
    const i = part.querySelector<HTMLInputElement>(`[name="${name}"]`);
    if (i) i.value = value;
  }
  part.hidden = !html;
  if (part.firstElementChild) part.firstElementChild.scrollTop = scroll;
  if (was.press || was.set)
    [...part.querySelectorAll<HTMLInputElement>("[data-press], [data-set]")]
      .find(
        ({ dataset, type, checked }) =>
          dataset.press === was.press &&
          dataset.set === was.set &&
          dataset.value === was.value &&
          (type !== "radio" || checked),
      )
      ?.focus({ preventScroll: true });
}
