// The screens around the mouse. The program's messages are made up here,
// because the permission exists only on a Mac. The moves themselves are tested
// in internal/act and internal/world.
import { dressed, press, shows, turned } from "../lib/player.mjs";
import { until } from "../lib/time.mjs";

export default async function mouse({ ok, still, begin }) {
  const { go } = await begin({ prefs: { playTalk: "hold" } });
  let tell;
  const sent = [];
  const page = await go((page) =>
    page.routeWebSocket(/api\/voice/, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((m) => {
        if (typeof m === "string") sent.push(JSON.parse(m));
        server.send(m);
      });
      server.onMessage((m) => ws.send(m));
      tell = (m) => ws.send(JSON.stringify({ type: "act", ...m }));
    }),
  );
  await dressed(page);
  await press(page, "play");
  await shows(page, { playing: "watching" });
  await turned(page, 1);
  tell({ state: "permit" });
  await shows(page, { permit: true });
  await still(page, "permit");
  await press(page, "permit");
  ok(
    "only the click asks the system",
    await until(() => sent.some((m) => m.type === "act-permit")),
  );
  tell({ state: "blocked" });
  await shows(page, { notice: "actBlocked", playing: "watching" });
  await still(page, "error-actBlocked");
  await press(page, "fix");
  await shows(page, { guide: "actBlocked" });
  await still(page, "guide-actBlocked");
  await page.keyboard.press("Escape");
}
