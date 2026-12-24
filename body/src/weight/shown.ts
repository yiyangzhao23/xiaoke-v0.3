// A frame as it really is: her bones where her weight has them, and the things in
// her hands with them. All the rest of it stays as she means it.
import type { Held } from "../items/index.ts";
import type { Frame } from "../motion/index.ts";
import { add, back, mul, size, sub, turned } from "../maths/index.ts";
import type { Aim, Body } from "./body/index.ts";

export function shownAs(
  { figure, names, tree, partOf }: Body,
  frame: Frame,
  { at, turn }: Aim,
): Frame {
  // What she holds is where her hand really is.
  function inHand(thing: Held): Held {
    const far = (hand: string) => size(sub(thing.at, at[partOf(hand)]));
    const hand = far("leftHand") < far("rightHand") ? "leftHand" : "rightHand";
    const i = partOf(hand);
    const by = mul(tree.turnOf(i), back(turn[i]));
    return {
      ...thing,
      at: add(tree.placeOf(i), turned(by, sub(thing.at, at[i]))),
      turn: mul(by, thing.turn),
    };
  }
  const bones = { ...frame.bones };
  names.forEach((name, i) => {
    const q = tree.turnOf(i);
    bones[name] = i ? mul(back(tree.turnOf(tree.parent[i])), q) : q;
  });
  const held = frame.held.map(inHand);
  return {
    ...frame,
    bones,
    hips: sub(tree.placeOf(0), figure.joint.hips),
    held,
  };
}
