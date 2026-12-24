// What the player does on her page (press, say, paste) and what stands there
// (view, and waiting until something shows).
export const view = (page) =>
  page.evaluate(() => {
    const { settings, ...rest } = window.__xiaoke.view();
    return { ...rest, settings };
  });
// Waits until the view has these values.
export const shows = (page, want, timeout = 30000) =>
  page
    .waitForFunction(
      (want) => {
        const v = window.__xiaoke?.view();
        return (
          v &&
          Object.entries(want).every(([k, x]) =>
            x === null ? v[k] === undefined : x === true ? !!v[k] : v[k] === x,
          )
        );
      },
      want,
      { timeout },
    )
    .catch(async () => {
      const { settings, ...now } = await view(page);
      void settings;
      if (now.confirm) now.confirm.picture = "…";
      throw new Error(
        `waited for ${JSON.stringify(want)}, have ${JSON.stringify(now)} ${JSON.stringify(await page.evaluate(() => window.__xiaoke.seen.errors))}`,
      );
    });
export const press = (page, what) =>
  page.click(`[data-press="${what}"]:visible`);
export async function say(page, text) {
  await page.fill(".type input", text);
  await page.press(".type input", "Enter");
}
export const turned = (page, n) =>
  page.waitForFunction((n) => window.__xiaoke.seen.turns.length >= n, n, {
    timeout: 25000,
  });

// Her figure has come.
export const dressed = (page) => shows(page, { body: true }, 40000);
// A message with a key in it, pasted anywhere on the first screen.
export const paste = async (page, text) => {
  await page.waitForSelector(".first input");
  await page.evaluate((text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text", text);
    document.body.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, text);
};

// The stand-in's answer has come, however soon it was spoken to the end.
export const answered = (page) =>
  page.waitForFunction(() => {
    const { lines, notice } = window.__xiaoke.view();
    return !notice && lines.at(-1)?.text.startsWith("你好呀");
  });
