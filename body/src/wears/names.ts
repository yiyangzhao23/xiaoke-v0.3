// What a piece is called: from its name in the file, in the languages figures are
// made in. Another kind of thing is one more entry in `words`. Names of colours
// are in colours.ts, names of a face in faces.ts.
import type { Piece } from "./piece.ts";
import { regionOf, type Region } from "./regions.ts";

// Words that tell what a piece is, in the languages figures are made in, and
// where such a thing can be. A name that does not fit its place is no name:
// a cape painted with the picture of the shoes is no shoe. `unit` marks
// things that are counted; of the others there is one, of many pieces.
export type Word = { is: RegExp; thing: string; on: Region[]; unit?: string };
const body: Region[] = ["neck", "chest", "hips", "arm", "leg"];
const words: Word[] = [
  {
    is: /butterfly|蝴蝶(?!结)|蝶々/,
    thing: "蝴蝶",
    on: ["head", "neck", ...body, "hand", "foot"],
    unit: "只",
  },
  { is: /hair|头发|頭髮|髪/, thing: "头发", on: ["head"] },
  { is: /iris|瞳/, thing: "眼睛", on: ["head"] },
  {
    is: /flower|rose|花(?!边)/,
    thing: "花",
    on: ["head", ...body, "hand", "foot"],
    unit: "朵",
  },
  {
    is: /ribbon|蝴蝶结|リボン/,
    thing: "蝴蝶结",
    on: ["head", ...body, "hand", "foot"],
    unit: "个",
  },
  { is: /glasses|眼镜|眼鏡|メガネ/, thing: "眼镜", on: ["head"] },
  { is: /headphone|headset|耳机/, thing: "耳机", on: ["head", "neck"] },
  { is: /earring|耳环|耳環|ピアス/, thing: "耳环", on: ["head"] },
  { is: /crown|王冠/, thing: "王冠", on: ["head"] },
  { is: /hat|cap|帽/, thing: "帽子", on: ["head"] },
  { is: /shoes?|boots?|sneakers?|鞋|靴/, thing: "鞋", on: ["foot", "leg"] },
  { is: /socks?|stockings?|袜|靴下/, thing: "袜子", on: ["foot", "leg"] },
  { is: /gloves?|手套|手袋/, thing: "手套", on: ["hand", "arm"] },
  { is: /backpack|背包|リュック/, thing: "背包", on: ["chest", "hips"] },
  { is: /scarf|围巾|マフラー/, thing: "围巾", on: ["neck", "chest"] },
  { is: /necklace|项链/, thing: "项链", on: ["neck", "chest"] },
  { is: /necktie|领带|ネクタイ/, thing: "领带", on: ["neck", "chest"] },
  { is: /belt|腰带|ベルト/, thing: "腰带", on: ["hips"] },
  { is: /cape|cloak|斗篷|マント/, thing: "斗篷", on: ["neck", "chest"] },
  {
    is: /onepiece|dress|连衣裙|ワンピース/,
    thing: "连衣裙",
    on: ["chest", "hips"],
  },
  { is: /skirt|裙|スカート/, thing: "裙子", on: ["hips", "leg"] },
  { is: /shorts|短裤/, thing: "短裤", on: ["hips", "leg"] },
  { is: /pants|trousers|jeans|裤|ズボン/, thing: "裤子", on: ["hips", "leg"] },
  { is: /bottoms?/, thing: "下装", on: ["hips", "leg"] },
  { is: /coat|jacket|外套|ジャケット/, thing: "外套", on: body },
  {
    is: /tops?|shirt|上衣|シャツ/,
    thing: "上衣",
    on: ["chest", "arm", "hips"],
  },
];
const face = /face|mouth|brow|lash|eye(?!glass)|highlight|睫毛|眉|脸|嘴|牙|舌/;

const tokens = (name: string) =>
  name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}々ー]+/u);
const matches = (w: Word, name: string) =>
  tokens(name).some((t) => {
    const m = w.is.exec(t);
    // An English word has to be the whole word: "cap" is not in "cape".
    return m && (!/[a-z]/.test(m[0]) || m[0] === t);
  });
/** What somebody means who says it in one of these languages. */
export const thingCalled = (said: string): string | undefined =>
  words.find((w) => matches(w, said))?.thing;
/** The word for a piece. It asks the material first: that is what the maker painted. */
export function wordFor(piece: Piece): Word | undefined {
  for (const name of piece.names.slice(0, 2)) {
    const w = words.find((w) => matches(w, name));
    if (w) return w.on.includes(regionOf(piece.on)) ? w : undefined;
  }
}

/** Whether it is a part of the face that nobody would ask her for. */
export const isFace = (p: Piece): boolean =>
  regionOf(p.on) === "head" && face.test(p.names[0].toLowerCase());
