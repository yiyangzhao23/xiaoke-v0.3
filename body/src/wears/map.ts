// The map of a figure: what she has on her, where, how many, in which colours.
// It is made once, when the figure is loaded, from its loose pieces (piece.ts).
// Names come from the figure's own file, and from notes beside it where the
// file does not tell. What has no good name is left out of her words
// (describe.ts).
import { alike, coloursOf } from "./colours.ts";
import { facesOf, type Faces } from "./faces.ts";
import { isFace, wordFor, type Word } from "./names.ts";
import { longest, type Piece, type Pieces } from "./piece.ts";
import { regionOf, wornOn, type Region } from "./regions.ts";
import {
  atBone,
  clusters,
  garments,
  single,
  type Joints,
  type Place,
  type Side,
  type Single,
} from "./single.ts";

/**
 * What the file of a figure does not tell (body/data/figures.json). `of` names
 * meshes or materials as the figure tool prints them. A note without it is about
 * something that is painted on or sewn to something else, and says itself where
 * that is.
 */
export type Note = {
  of?: string[];
  thing: string; // "" leaves it out
  on?: string[]; // bones, one thing at each
  unit?: string; // 只, 朵: it is counted
  count?: number; // how many there are in all, looked at by a person
  colours?: string[];
};

/** Things of one kind at one place. Its place is that of the largest. */
export type Thing = Place & {
  thing: string;
  part: boolean; // of her own body, not worn
  side: Side;
  count: number;
  sure: boolean; // whether a person has counted
  unit: string; // 只, 朵, or nothing for what is not counted
  colours: string[]; // the strongest first
  each: Place[]; // every single one, the largest first
};
export type FigureMap = Faces & {
  things: Thing[];
  unnamed: { names: string[]; on: string; size: number; colours: string[] }[];
};

// What is known of things besides where they are.
type Kind = {
  thing: string;
  part?: boolean;
  unit?: string;
  colours?: string[];
  count?: number;
};

/** Notes go before the names in the file. */
export function mapFigure(
  { pieces, joint, moves }: Pieces,
  notes: Note[] = [],
): FigureMap {
  const left = new Set(pieces.filter((p) => !p.skin));
  const noted = notes.flatMap((note) => fromNote(joint, note, left));
  const { things, unnamed } = fromNames(joint, left);
  const own = limbs(
    joint,
    pieces.filter((p) => p.skin),
  );
  return { things: [...noted, ...things, ...own], ...facesOf(moves), unnamed };
}

// ---- from what is known to things ----------------------------------------------

function thingOf(singles: Single[], is: Kind): Thing {
  singles.sort((a, b) => b.place.size - a.place.size);
  const each = singles.map((s) => s.place);
  return {
    thing: is.thing,
    part: is.part ?? false,
    side: singles[0].side,
    count: is.count ?? each.length,
    sure: is.count !== undefined,
    unit: is.unit ?? "",
    colours: is.colours ?? coloursOf(singles.flatMap((s) => s.pieces)),
    ...each[0],
    each,
  };
}

// One entry for each region and side a thing is found at. A person's count
// is for all of them: it holds here if there is one place, or if it agrees.
function spread(
  joint: Joints,
  all: Piece[],
  is: Kind & { home?: Region },
): Thing[] {
  const { home, ...kind } = is;
  const singles = (is.unit ? clusters(all) : garments(all)).map((p) =>
    single(joint, p, { home }),
  );
  const groups: Single[][] = [];
  for (const s of singles) {
    const group = groups.find(
      ([o]) =>
        o.side === s.side &&
        wornOn(o.place.on) === wornOn(s.place.on) &&
        (!is.unit || alike(coloursOf(o.pieces), coloursOf(s.pieces))),
    );
    if (group) group.push(s);
    else groups.push([s]);
  }
  return groups.map((group) => {
    let { count } = is;
    if (count === singles.length) count = group.length;
    else if (groups.length > 1) count = undefined;
    return thingOf(group, { ...kind, count });
  });
}

// ---- where the names come from -------------------------------------------------

// The things of one note. It takes its pieces out of those that are left.
function fromNote(joint: Joints, note: Note, left: Set<Piece>): Thing[] {
  const { of, thing, unit, count, colours } = note;
  if (!of)
    return (note.on ?? []).map((bone) =>
      thingOf([atBone(joint, bone)], { thing, unit, colours: colours ?? [] }),
    );
  const mine = [...left].filter((p) => p.names.some((n) => of.includes(n)));
  for (const p of mine) left.delete(p);
  if (!mine.length || !thing) return [];
  return spread(joint, mine, { thing, unit, count, colours });
}

// The things that the file itself has a name for, and what is without one.
function fromNames(
  joint: Joints,
  pieces: Iterable<Piece>,
): Pick<FigureMap, "things" | "unnamed"> {
  const named = new Map<Word, Piece[]>();
  const unnamed: FigureMap["unnamed"] = [];
  for (const p of pieces) {
    const w = wordFor(p);
    if (w) named.set(w, [...(named.get(w) ?? []), p]);
    else if (!isFace(p))
      unnamed.push({
        names: p.names,
        on: p.on,
        size: longest(p),
        colours: coloursOf([p]),
      });
  }
  const things = [...named].flatMap(([{ thing, unit, on }, mine]) => {
    if (thing !== "头发" && thing !== "眼睛")
      return spread(joint, mine, {
        thing,
        unit,
        home: unit ? undefined : on[0],
      });
    const whole = single(joint, mine, { on: "head", side: "middle" });
    return [thingOf([whole], { thing, part: true })];
  });
  return { things, unnamed };
}

// Her arms and legs, with a colour where they are painted in one that her face
// does not have.
const limbNames = [
  ["leg", "腿"],
  ["foot", "脚"],
  ["hand", "手"],
  ["arm", "手臂"],
] as const;
function limbs(joint: Joints, skins: Piece[]): Thing[] {
  const plain = coloursOf(
    skins.filter((p) => /head|neck/.test(regionOf(p.on))),
  );
  return (["left", "right"] as const).flatMap((side) =>
    limbNames.flatMap(([region, thing]) => {
      const mine = skins.filter(
        (p) => regionOf(p.on) === region && p.on.startsWith(side),
      );
      if (!mine.length) return [];
      const [colour] = coloursOf(mine);
      const colours = !colour || plain.includes(colour) ? [] : [colour];
      return [
        thingOf([single(joint, mine, { side })], {
          thing,
          part: true,
          colours,
        }),
      ];
    }),
  );
}
