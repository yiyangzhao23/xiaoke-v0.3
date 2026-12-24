// What each part of the walk through the page (checks/page/*.mjs) is given:
// ok, still, begin and atEnd.
import { join } from "node:path";
import { fakeMic, open, pretendWindow } from "./browser.mjs";
import { fakeOpenRouter } from "./fake-openrouter.mjs";
import { program } from "./program.mjs";
import { tally } from "./tally.mjs";
import { wait } from "./time.mjs";

export function walk(out) {
  const { ok, failed, code } = tally();
  const ends = [];
  // To be closed when the part is over, in this order.
  const atEnd = (...close) => void ends.push(...close);

  // A picture of the page for OUT. Her drawing stands still in these checks, so
  // she is drawn once here, and again when the view has come nearer or gone
  // away. anew: draw her in any case.
  let near;
  async function still(page, name, { anew = false } = {}) {
    if (anew) near = undefined;
    if (process.env.STILLS === "0") return;
    await wait(700);
    const now = await page.evaluate(
      () => document.querySelector("#app").dataset.near,
    );
    if (now !== near || (await page.evaluate(() => !window.drawnOnce))) {
      near = now;
      await page.evaluate(() => {
        window.drawnOnce = window.__xiaoke.view().body;
        if (window.drawnOnce) window.__xiaoke.body().test.frame(true);
      });
    }
    await page.screenshot({ path: join(out, name + ".png") });
  }

  // Everything a part needs: the stand-in for the service, the program (her)
  // and a browser; go opens her page, after prepare(page). films are switches
  // for what the camera shows; the other options are those of program().
  async function begin({ service, mic = true, films = [], ...options } = {}) {
    service ??= await fakeOpenRouter({ secondsPerChar: 0.1 });
    const her = await program({ base: service.base, ...options });
    const browser = await open({ args: [...(mic ? fakeMic : []), ...films] });
    atEnd(
      () => browser.close(),
      () => her.stop(),
      () => service.server.closeAllConnections(),
      () => service.server.close(),
    );
    const visitor = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const go = async (prepare) => {
      const page = await visitor.newPage();
      page.on("pageerror", (e) => ok("no page error", false, e.message));
      await pretendWindow(page);
      await prepare?.(page);
      await page.goto(her.url);
      await page.waitForFunction(
        () => window.__xiaoke?.body() || window.__xiaoke?.view().block,
      );
      await page.evaluate(() => window.__xiaoke.body()?.test.pause(true));
      return page;
    };
    return { service, her, visitor, go };
  }

  return {
    given: { ok, still, begin, atEnd, out },
    failed,
    code,
    async end() {
      for (const close of ends.splice(0)) await close();
    },
  };
}
