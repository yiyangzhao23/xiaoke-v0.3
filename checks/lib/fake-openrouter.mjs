// A loopback stand-in for OpenRouter, for checks without paid calls. This file
// is the server: the key, the sign-in page with one link that says yes, and
// failing on demand. What it answers is in fake-judge.mjs (judging pictures and
// words), fake-chat.mjs (her lines and tool calls) and fake-sound.mjs (her
// voice and hearing).
import { createServer } from "node:http";
import { chat } from "./fake-chat.mjs";
import { judged } from "./fake-judge.mjs";
import { speak, transcribe } from "./fake-sound.mjs";

export const fakeKey = "sk-or-fake-0123456789abcdef";
export function fakeOpenRouter({
  delayMs = 120,
  secondsPerChar = 0.16,
  // TTS streams 200 ms chunks this many times faster than real time.
  ttsSpeed = 0,
  // TTS starts with this much silence, as the real synthesizer does.
  leadMs = 0,
  // Milliseconds before a question about a picture is answered, in turn.
  seeMs = [],
  // What she does when she sees the window: (the player's words, how many
  // calls she has made in this turn, the last result) => {task, moves},
  // {say}, or nothing for an ordinary answer.
  plan,
  looks, // the same three => the arguments of a look, or nothing
  says, // (words, the whole request) => her whole answer, or nothing
  // Do these words need the window, and was that answer only a hint?
  needs = (words) => !/点.?头|谢谢/.test(words),
  hinted = () => false,
  // Is it a movement she has to learn first, or one to be done better?
  learns = () => false,
  better = () => false,
  // What every request with a price costs.
  cost = 0,
  // And the tokens that a chat request tells of, in the service's form.
  tokens = {},
} = {}) {
  // Set to make requests fail: {path: status}, 0 breaks the connection off,
  // and "wait" never answers. "/audio/speech MODEL" is for one model alone.
  const fail = {};
  // What the key may still spend; null: it has no limit of its own.
  const key = { left: null };
  const calls = []; // the path of every request
  const models = []; // for every chat request, which one
  const pictures = []; // for every chat request, whether it had one
  const shown = []; // and what was: [{ jpeg, detail }]
  const heard = []; // the samples of every recording that came

  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      const raw = Buffer.concat(chunks);
      const body = raw.toString();
      const url = new URL(req.url, "http://127.0.0.1");
      const json = (value) => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(value));
      };
      calls.push(url.pathname);
      if (url.pathname === "/signin-page") return signIn(url, res);
      if (url.pathname === "/auth/keys") return json({ key: fakeKey });
      if (req.headers.authorization !== `Bearer ${fakeKey}`)
        return void res.writeHead(401).end();
      const alone = `${url.pathname} ${/"model":\s*"([^"]+)"/.exec(body)?.[1]}`;
      if (url.pathname in fail || alone in fail) {
        const how = fail[url.pathname] ?? fail[alone];
        if (how === "wait") return;
        if (how) res.writeHead(how).end();
        else req.socket.destroy();
        return;
      }
      if (url.pathname === "/key")
        return json({ data: { limit_remaining: key.left } });
      await new Promise((r) => setTimeout(r, delayMs));
      if (req.url === "/decisions")
        return json(judged(body, { needs, hinted, learns, better }));
      if (req.url === "/chat/completions")
        return chat(body, res, {
          ...{ seeMs, plan, looks, says, cost, tokens },
          ...{ calls, models, pictures, shown },
        });
      if (req.url === "/audio/speech")
        return speak(body, res, { secondsPerChar, ttsSpeed, leadMs });
      if (req.url === "/audio/transcriptions") {
        heard.push(transcribe(raw, body));
        return json({ text: "你好小可" });
      }
      res.writeHead(404).end();
    });
  });
  return new Promise((ok) =>
    server.listen(0, "127.0.0.1", () =>
      ok({
        ...{ server, calls, pictures, shown, models, heard, fail, key },
        base: `http://127.0.0.1:${server.address().port}`,
      }),
    ),
  );
}

function signIn(url, res) {
  const back = new URL(url.searchParams.get("callback_url"));
  back.searchParams.set("state", url.searchParams.get("state"));
  back.searchParams.set("code", "stand-in");
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><a id="yes" href="${back}">yes</a>`);
}
