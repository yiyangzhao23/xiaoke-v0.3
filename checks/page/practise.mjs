// She tries a line without being seen, and a program that a model wrote gets
// no further than its own worker.
import { dressed } from "../lib/player.mjs";
import { until } from "../lib/time.mjs";

export default async function practise({ ok, begin }) {
  const { go } = await begin({ mic: false });
  const page = await go();
  await dressed(page);
  const asked = [];
  const refused = [];
  page.on("requestfailed", (r) =>
    refused.push([r.url(), r.failure()?.errorText]),
  );
  page.on("response", (r) => asked.push(r.url()));
  const does = (what) =>
    page.evaluate((w) => window.__xiaoke.body().practise(w), what);
  const line = { right: { at: "headTop" } };
  const one = await does({ line });
  ok("a line is told in words", /右手在头顶/.test(one.text));
  const program = `for (const side of ["left", "right"]) line({ [side]: "up" });`;
  const { line: made } = await does({ program });
  ok("a program makes a line", made?.then?.length === 2, made);
  const own = await page.evaluate(() => {
    window.__xiaoke.body().learn({ 摸头: { right: { at: "headTop" } } });
    return window.__xiaoke.body().practise({ line: { do: "摸头" } });
  });
  ok("what she has learnt has a name", /右手在头顶/.test(own.text));
  const names =
    "fetch WebSocket importScripts postMessage indexedDB caches navigator Worker onmessage self";
  const { line: left } = await does({
    program: `const all = Function("return this")();
      import("/probe-import.js").catch(() => {});
      line("${names}".split(" ").filter((n) => all[n] !== undefined));`,
  });
  ok("nothing of the browser is left to it", left?.length === 0, left);
  const probe = () => refused.find(([u]) => u.includes("probe"));
  await until(probe); // the browser tells of it a little later
  const [, why] = probe();
  const came = asked.some((u) => u.includes("probe"));
  ok("and it loads nothing", why === "csp" && !came, why);
  const { failed } = await does({ program: "for (;;);" });
  ok("one that never ends is ended", /come to an end/.test(failed), failed);
  await page.route("**/assets/sealed-*", async (route) => {
    const r = await route.fetch();
    const { "content-security-policy": _, ...headers } = r.headers();
    await route.fulfill({ response: r, headers });
  });
  const open = await does({ program });
  ok("without the walls none runs", /walls/.test(open.failed), open.failed);
}
