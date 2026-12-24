// What each hand is to do from now on: what a line asks of it, what the things in her
// hands need, what the other hand needs of it, how she lies, or nothing. Where it goes
// for that and how: going/.
import { other, type Hand, type Lies, type Side } from "../score/index.ts";
import type { Cue, Life } from "../timing/index.ts";
import { rest, touchesOther, type Arms } from "./arm/index.ts";
import type { Holding } from "./holding/index.ts";
import { armsFolded, close, laid, offered } from "./lays.ts";

export type Asked = Record<Side, Cue<Hand> | undefined>;
export type Asks = {
  // Gives whether that hand has something else to do than before.
  take: (side: Side, t: number, asked: Asked) => boolean;
};

// Writes into her arms what they are to do. Lying is how she lies at the moment.
export function createAsks(
  arm: Arms,
  life: Life,
  holding: Holding,
  lying: () => Lies | "between" | undefined,
): Asks {
  const meant: Record<Side, Hand> = { left: rest, right: rest };
  // How she lay when that arm was last placed.
  const lain: Partial<Record<Side, Lies | "between">> = {};
  let offer: { to: Cue<Hand>; cue: Cue<Hand> } | undefined;

  // A hand that is to be touched and has nothing else to do comes up for it.
  function offers(side: Side, theirs: Cue<Hand> | undefined) {
    const at = theirs?.value.at;
    if (theirs && at && touchesOther(other[side], at) && offer?.to !== theirs) {
      const value = offered(at, theirs.value.fingers);
      offer = { to: theirs, cue: { ...theirs, id: -1, value } };
    }
    return offer?.to === theirs ? offer?.cue : undefined;
  }
  // What the hand does for its cue, all that is not said filled in.
  function filled(side: Side, cue: Cue<Hand> | undefined, theirs?: Hand): Hand {
    const down = lying();
    const said = cue?.value ?? life.mood[side] ?? rest;
    // What a line does not say about the hand is what it was asked before.
    let hand =
      cue && !said.at ? { ...meant[side], ...said, at: meant[side].at } : said;
    if (!holding.own(cue)) meant[side] = hand;
    if (down && (!hand.at || hand.at.loose))
      hand = { ...hand, at: down === "between" ? close : laid(down, side) };
    if (cue && hand.at?.loose && !said.at)
      hand = {
        at: { on: "chest", at: [0.85, 0.1, 1.05], free: true },
        ...said,
      };
    // Each hand on the other arm: her arms are folded.
    if (hand.at?.bone && theirs?.at?.bone)
      if (touchesOther(side, hand.at) && touchesOther(other[side], theirs.at))
        hand = { ...hand, at: armsFolded[side] };
    hand = holding.with(side, hand);
    // Beside her board a sign is seen next to what is on it.
    if (holding.shown() && hand.fingers?.sign && hand.at?.on === "chest")
      hand = { ...hand, at: { ...hand.at, sign: holding.beside } };
    return hand;
  }

  return {
    take(side, t, asked) {
      const a = arm[side];
      const theirs = asked[other[side]];
      const offered = offers(side, theirs);
      const cue = holding.cueOf(side, asked[side] ?? offered, !!theirs);
      const down = lying();
      // On the floor an arm that only hangs lies there too, or props her up.
      const lays = down !== lain[side] && (!cue || !!a.hand.at?.loose);
      lain[side] = down;
      if (cue === a.cue && a.begun > -9 && !a.anew && !lays) return false;
      a.anew = false;
      const first = a.begun <= -9;
      a.cue = cue;
      a.hand = filled(side, cue, theirs?.value);
      a.feel = cue?.feel ?? life.feelOf();
      a.vary = life.random();
      a.begun = t;
      return !first;
    },
  };
}
