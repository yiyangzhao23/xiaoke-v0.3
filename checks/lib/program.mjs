// Starts the built program (XIAOKE, default bin/xiaoke) in a new folder, with a
// stand-in for the paid service. The browser is in browser.mjs, what the player
// does in player.mjs. Set in the environment:
//
//   DATA       a folder with files already downloaded: pojian.vrm and the
//              recognizer's folder. Without it she arrives without a body.
//   LIBRARIES  the recognizer's libraries, for this computer. Without them
//              she cannot hear.
//   ARCHIVE    the recognizer's archive as it is downloaded; for "download"
//   PW_EXECUTABLE   the Chromium to use, if not Playwright's own
//   SOFTWARE   set: draw her without the graphics card
//   STILLS     0: checks/page.mjs keeps no pictures
//   EXTRA_ARGS more switches for the program
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fakeKey } from "./fake-openrouter.mjs";
import { until, wait } from "./time.mjs";

// Ends a check that would only fail later, and with a riddle: without
// LIBRARIES she cannot hear, and the page then never speaks of a microphone.
export function needs(...names) {
  const missing = names.filter((n) => !process.env[n]);
  if (!missing.length) return;
  console.error(
    `This check needs ${missing.join(" and ")} set. What each is stands at the top of checks/lib/program.mjs.`,
  );
  process.exit(2);
}

// The folders of what she can hear with.
const hears = JSON.parse(
  readFileSync(
    new URL("../../internal/recognizer/recognizers.json", import.meta.url),
  ),
).map(({ name }) => name);

// prefs: her settings, as if chosen before; by default the first hello is
// over. key: false starts without one.
// models: which models she uses, where not ours (internal/provider/models.json).
// data: a folder to go on with, instead of a new one with the files of DATA.
export async function program({
  base,
  prefs,
  key = true,
  args = [],
  models,
  data,
} = {}) {
  const dir = mkdtempSync(join(tmpdir(), "xiaoke-page-"));
  const kept = data;
  data ??= join(dir, "data");
  mkdirSync(data, { recursive: true });
  if (process.env.DATA && !kept)
    for (const f of readdirSync(process.env.DATA))
      if (hears.includes(f) || f.endsWith(".vrm"))
        symlinkSync(resolve(process.env.DATA, f), join(data, f));
  if (!kept || prefs)
    writeFileSync(
      join(data, "settings.json"),
      JSON.stringify(prefs === null ? {} : { met: true, ...prefs }),
    );
  if (models) writeFileSync(join(data, "models.json"), JSON.stringify(models));
  const urlFile = join(dir, "url");
  const child = spawn(
    process.env.XIAOKE ?? "bin/xiaoke",
    ["-port", "0", "-open=false", "-browser", "log"].concat(
      ["-url-file", urlFile, "-data", data],
      ["-trace", join(dir, "trace.jsonl")],
      base ? ["-api-base", base] : [],
      key ? ["-key-stdin"] : [],
      process.env.LIBRARIES ? ["-libraries", process.env.LIBRARIES] : [],
      args,
      (process.env.EXTRA_ARGS ?? "").split(" ").filter(Boolean),
    ),
    {
      stdio: ["pipe", "ignore", "inherit"],
      // Its own place for a key, and no keychain of this machine.
      env: {
        ...process.env,
        XDG_CONFIG_HOME: join(dir, "config"),
        DBUS_SESSION_BUS_ADDRESS: "unix:path=/nonexistent",
      },
    },
  );
  child.stdin.end(key ? fakeKey + "\n" : "");
  const gone = new Promise((r) => child.once("exit", r));
  await until(
    () => existsSync(urlFile) && readFileSync(urlFile, "utf8").includes("?t="),
  );
  return {
    dir,
    data,
    child,
    gone,
    url: readFileSync(urlFile, "utf8").trim(),
    // One line for each turn: times, no content.
    trace: () =>
      readFileSync(join(dir, "trace.jsonl"), "utf8")
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l)),
    async stop() {
      child.kill("SIGINT");
      await Promise.race([gone, wait(3000)]);
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
