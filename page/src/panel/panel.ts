// The developer's panel: what she costs, asks for and does, for whoever works
// on her. It is loaded only with ?debug in the page's address. The program
// sends small events (internal/wire/panel.go); they are kept here by kind, and
// each view is one function that makes HTML of them, in a file of its own.
// Another view is one more line in `views`.
import type { Panel } from "../program/index.ts";
import { logs } from "./logs.ts";
import { money } from "./money.ts";
import "./panel.css";
import { requests } from "./requests.ts";
import type { Now, Seen } from "./seen.ts";
import { state } from "./state.ts";

type View = Readonly<{ name: string; draw: (seen: Seen) => string }>;
const views: readonly View[] = [
  { name: "花费", draw: money },
  { name: "请求", draw: requests },
  { name: "状态", draw: state },
  { name: "日志", draw: logs },
];
const often = 500; // ms between two looks

/**
 * Opens it beside the page. `watch` asks the program for events from now on,
 * and returns how to stop that.
 */
export function openPanel(
  watch: (take: (told: Panel) => void) => () => void,
  now: () => Now,
): void {
  const seen: Seen = {
    ...{ request: [], step: [], log: [] },
    now: now(),
    open: new Set(),
  };
  const stop = watch((told) => keep(seen, told));
  const panel = document.createElement("aside");
  panel.className = "panel";
  panel.innerHTML = `<nav>${views.map((v, i) => `<button type="button" data-view="${i}">${v.name}</button>`).join("")}<button type="button" data-close aria-label="关掉">×</button></nav>`;
  const body = document.createElement("div");
  panel.append(body);
  let view = 0;
  let shown = "";
  function draw() {
    seen.now = now();
    const next = views[view].draw(seen);
    if (next === shown) return;
    body.innerHTML = shown = next;
  }
  function turn(to: number) {
    view = to;
    panel
      .querySelectorAll("[data-view]")
      .forEach((b, i) => b.setAttribute("aria-pressed", String(i === to)));
    draw();
  }
  const timer = setInterval(draw, often);
  panel.addEventListener("click", ({ target }) => {
    if (!(target instanceof Element)) return;
    const { dataset } = target.closest("button") ?? {};
    if (!dataset) return;
    if (dataset.view) turn(Number(dataset.view));
    if (dataset.request) {
      const n = Number(dataset.request);
      if (!seen.open.delete(n)) seen.open.add(n);
      draw();
    }
    if ("close" in dataset) {
      clearInterval(timer);
      stop();
      panel.remove();
    }
  });
  document.body.append(panel);
  turn(0);
}

// Every request counts for the sums; of the rest the newest will do.
function keep(seen: Seen, { events, books }: Panel) {
  for (const { at, request, step, log } of events) {
    if (request) seen.request.push(request);
    if (step) seen.step.push(step);
    if (log) seen.log.push({ at, text: log.text });
  }
  seen.step.splice(0, seen.step.length - 2000);
  seen.log.splice(0, seen.log.length - 500);
  seen.books = books;
}
