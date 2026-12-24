// The page of settings, line by line. The player's own services, at its end, are
// in services.ts. What a choice does is in app/player/settings.ts.
import { camera, sees, settings } from "../../texts/index.ts";
import { button, choice, esc, h1, row, sets } from "../html.ts";
import type { Look } from "../html.ts";
import type { PressName } from "../presses.ts";
import type { Settings, View } from "../view.ts";
import { servicesHtml } from "./services.ts";

const small = (s: string) => `<p class="small">${s}</p>`;
// A name, and what can be chosen; under it, what that means.
const line = (name: string, body: string, more = "") =>
  `<div class="line"><h2>${name}</h2><div>${body}${more ? small(more) : ""}</div></div>`;

/** The whole page. */
export function settingsHtml(v: View): string {
  const s = v.settings;
  const { chatty, place, learns, avatar, account } = settings;
  return `<div class="settings">
<div class="head">${h1(settings.title)}${row(button("quit-ask", settings.quit, "soft"), button("settings-done", settings.done, "main"))}</div>
${line(chatty.name, choice("chatty", s.chatty, chatty.choices))}
${talkLine(s)}
${microphoneLine(v)}
${voiceLine(s)}
${line(settings.sees, `<p>${sees[s.chatty]}</p><p>${camera}</p>`)}
${line(place.name, choice("place", s.place, place.choices))}
${localLine(v)}
${line(learns.name, choice("learns", s.learns ? "on" : "off", learns.choices), learns.what)}
${learntLine(v)}
${line(avatar.name, row(`<span>${esc(s.avatar)}</span>`, `<label class="button soft">${avatar.change}<input type="file" accept=".vrm"></label>`))}
${moneyLine(s)}
${line(account.name, row(`<span>${esc(s.account)}</span>`, button("logout", account.change, "soft")))}
${servicesHtml(v)}
</div>`;
}

function talkLine(s: Settings): string {
  const { talk } = settings;
  const auto = s.talk === "auto" || s.playTalk === "auto";
  const pair = (name: string, choices: string) =>
    `<div class="pair"><span>${name}</span>${choices}</div>`;
  return line(
    talk.name,
    pair(talk.usually, choice("talk", s.talk, talk.choices)) +
      pair(
        talk.playing,
        choice("playTalk", s.playTalk ?? "", talk.choicesPlaying),
      ),
    auto ? talk.auto : talk.hold,
  );
}

// Which one hears, and with a bar that it does.
function microphoneLine(v: View): string {
  const { microphone } = settings;
  const own = v.settings.microphone;
  const now = v.microphone;
  const there = v.microphones ?? [];
  const names = own && !there.includes(own) ? [...there, own] : there;
  const options = names.map(
    (n) =>
      `<option value="${esc(n)}" ${n === own ? "selected" : ""}>${esc(n)}${there.includes(n) || now === undefined ? "" : microphone.away}</option>`,
  );
  const hears =
    now === undefined
      ? button("try-mic", microphone.try, "soft")
      : `<span class="loud" role="img" aria-label="${microphone.bar}"><i></i></span><span class="small">${microphone.speak}</span>`;
  return line(
    microphone.name,
    row(
      `<select ${sets("microphone")} aria-label="${microphone.name}"><option value="">${microphone.usual}</option>${options.join("")}</select>`,
      hears,
    ),
    now && now !== own ? microphone.inUse(esc(now)) : "",
  );
}

function voiceLine(s: Settings): string {
  const { voice } = settings;
  const voices = s.voices.map((v) => [v.name, v.label] as const);
  const volume = `<label class="range">${voice.volume}<input type="range" min="0" max="100" value="${s.volume}" ${sets("volume")}></label>`;
  return line(
    voice.name,
    choice("voice", s.voice, voices) +
      row(button("try-voice", voice.try, "soft"), volume),
  );
}

function localLine(v: View): string {
  const { local } = settings;
  return line(
    local.name,
    choice("local", v.local ? "on" : "off", local.choices),
    local.what,
  );
}

// What she has learnt, each to be forgotten after one more question.
function learntLine(v: View): string {
  if (!v.learnt?.length) return "";
  const { learnt } = settings;
  const all = v.learnt.map((name) => {
    const press = (what: PressName, label: string, look: Look) =>
      `<button type="button" data-press="${what}" data-value="${esc(name)}" class="${look}" aria-label="${label}：${esc(name)}">${label}</button>`;
    return v.forget === name
      ? `<li><span>${learnt.ask(esc(name))}</span>${press("forget", learnt.forget, "main")}${press("forget-not", learnt.keep, "quiet")}</li>`
      : `<li><span>${esc(name)}</span>${press("forget-ask", learnt.forget, "soft")}</li>`;
  });
  return line(learnt.name, `<ul class="learnt">${all.join("")}</ul>`);
}

function moneyLine(s: Settings): string {
  const { money } = settings;
  const dollars = (n: number) => `$${n.toFixed(2)}`;
  const left =
    s.left === undefined ? "" : `<span>${money.left} ${dollars(s.left)}</span>`;
  const caps = [...new Set([0.5, 1, 2, 5, s.hourCap])]
    .sort((a, b) => a - b)
    .map(
      (n) =>
        `<option value="${n}" ${n === s.hourCap ? "selected" : ""}>${dollars(n)}</option>`,
    );
  return line(
    money.name,
    `<p class="money">${money.today} ${dollars(s.spentToday)}<span>${money.hour} ${dollars(s.spentHour)}</span>${left}</p><label class="cap">${money.cap}<select ${sets("hourCap")}>${caps.join("")}</select></label>`,
  );
}
