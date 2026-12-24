// The end of the settings: services of the player's own in place of ours. What
// they fill in is read and tried in app/player/services.ts, by the names of
// these fields.
import type { SlotName } from "../../program/index.ts";
import { services } from "../../texts/index.ts";
import { esc, row, sets, submits } from "../html.ts";
import type { View } from "../view.ts";

const slotNames: readonly SlotName[] = ["chat", "hear", "voice", "judge"];
const small = (s: string) => `<p class="small">${s}</p>`;

/** The part that folds out, with a form for each of the four. */
export function servicesHtml(v: View): string {
  const { modelsWrong } = v.settings;
  const came = v.advanced
    ? `<span role="status">${esc(v.advanced)}</span>`
    : "";
  return `<details ${v.advancedOpen ? "open" : ""}><summary>${services.title}</summary>
<form ${submits("advanced")}>${small(services.what)}${modelsWrong ? small(esc(modelsWrong)) : ""}
${slotNames.map((id) => slotHtml(v, id)).join("")}
${row(`<button class="soft">${services.save}</button>`, came)}</form></details>`;
}

function slotHtml(v: View, id: SlotName): string {
  const { own } = v.settings.slots[id];
  const name = services.names[id];
  return `<fieldset><legend>${name}</legend><select ${sets(`slot-${id}`)} aria-label="${name}"><option value="auto">${services.usual}</option><option value="own" ${own ? "selected" : ""}>${services.own}</option></select>${own ? fieldsHtml(v, id) : ""}</fieldset>`;
}

function fieldsHtml(v: View, id: SlotName): string {
  const { address, model, speaker = "" } = v.settings.slots[id];
  const field = (label: string, name: string, value: string) =>
    `<label>${label}<input name="${id}-${name}" value="${esc(value)}"></label>`;
  const hint = address.startsWith("https://openrouter.ai/")
    ? services.sameKey
    : services.keptKey;
  return [
    field(services.address, "address", address),
    field(services.model, "model", model),
    id === "voice" ? field(services.speaker, "speaker", speaker) : "",
    `<label>${services.key}<input name="${id}-key" class="secret" autocomplete="off" spellcheck="false" placeholder="${hint}"></label>`,
    id === "judge" ? small(services.judgeOnly) : "",
    id === "hear" ? small(services.hearSends) : "",
  ].join("");
}
