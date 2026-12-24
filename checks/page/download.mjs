// The two large files, broken off halfway and gone on with. The real files,
// hashes checked, come from a server on this computer; ARCHIVE is the
// recognizer's archive that it gives out (lib/program.mjs).
import { createReadStream, mkdtempSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { dressed, press, shows } from "../lib/player.mjs";
import { needs } from "../lib/program.mjs";
import { until } from "../lib/time.mjs";

export default async function download({ ok, still, begin, atEnd }) {
  needs("ARCHIVE");
  const from = {
    "model.vrm": join(process.env.DATA, "pojian.vrm"),
    [basename(process.env.ARCHIVE)]: process.env.ARCHIVE,
  };
  const asked = []; // file, first byte asked for, bytes sent
  let breaks = { "model.vrm": 40e6 };
  let down = false;
  const store = createServer((req, res) => {
    const name = basename(req.url);
    if (down) return req.socket.destroy();
    const size = statSync(from[name]).size;
    const at = +(/bytes=(\d+)-/.exec(req.headers.range ?? "")?.[1] ?? 0);
    const one = { name, at, sent: 0 };
    asked.push(one);
    res.writeHead(at ? 206 : 200, {
      "Content-Length": size - at,
      ...(at && { "Content-Range": `bytes ${at}-${size - 1}/${size}` }),
    });
    createReadStream(from[name], { start: at })
      .on("data", function (b) {
        one.sent += b.length;
        if (at + one.sent > (breaks[name] ?? Infinity)) {
          down = true;
          this.destroy();
          req.socket.destroy();
        }
      })
      .pipe(res);
  });
  await new Promise((r) => store.listen(0, "127.0.0.1", r));
  const data = mkdtempSync(join(tmpdir(), "xiaoke-download-"));
  atEnd(
    () => store.closeAllConnections(),
    () => store.close(),
    () => rmSync(data, { recursive: true, force: true }),
  );
  const options = {
    data,
    args: ["-download-base", `http://127.0.0.1:${store.address().port}`],
  };
  const first = await begin({ ...options, prefs: null, key: false });
  const page = await first.go();
  await shows(page, { screen: "meet" });
  await shows(page, { notice: "avatarFailed" }, 20000);
  await still(page, "download-broken");
  const kept = statSync(join(data, "pojian.vrm.part")).size;
  ok("broken off: the page says so and keeps what came", kept > 30e6, kept);
  down = false;
  breaks = { [basename(process.env.ARCHIVE)]: 90e6 };
  await press(page, "fix");
  await until(() => asked.length > 1);
  ok("继续下载 goes on from there", asked[1].at === kept, asked[1].at);
  // The second file breaks off, and the player quits.
  await until(() => down, 30000);
  await page.evaluate(() => fetch("/api/quit", { method: "POST" }));
  await first.her.gone;
  down = false;
  breaks = {};
  const before = asked.length;
  const second = await begin({ ...options, prefs: { met: true } });
  const later = await second.go();
  await dressed(later);
  ok(
    "the next start goes on with the second by itself, and she is there",
    asked.length === before + 1 && asked[before].at > 80e6,
    asked[before]?.at,
  );
  const have = await later.evaluate(async () =>
    (await fetch("/api/files?avatar=1")).json(),
  );
  ok("both files are whole", have.ear && have.avatar);
  await still(later, "download-second-start");
  console.log(JSON.stringify(asked));
}
