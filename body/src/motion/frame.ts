// One frame of her. First every part takes up what is asked of it now; then she is
// worked out from the ground up: feet and hips, trunk and head, arms, what she holds,
// her face, and how she is seen.
import {
  about,
  back,
  clamp,
  degree,
  mul,
  sub,
  type Quat,
} from "../maths/index.ts";
import {
  sides,
  type Hand,
  type Look,
  type Pose,
  type Side,
  type Tread,
} from "../score/index.ts";
import type { Cue } from "../timing/index.ts";
import type { Drawn } from "../arms/index.ts";
import type { Carry } from "./carry.ts";
import type { Asks, Parts } from "./her/index.ts";
import type { Sight } from "./seen.ts";
import type { Frame } from "./types.ts";

const shownFor = 11; // seconds that she holds up what she has drawn

type Asked = Record<Side, Cue<Hand> | undefined>;
// What she does in this frame, as far as others need it.
type Now = {
  pose: Cue<Pose> | undefined;
  drawn: Cue<Drawn> | undefined;
  opens: boolean; // her side is to the viewer for it
};

// Gives the frames of one body, for later and later times.
export function createFrame(
  parts: Parts,
  asks: Asks,
  carry: Carry,
  sight: Sight,
): (t: number) => Frame {
  const { her, life, view, ground, face, legs, posture, hands } = parts;
  const { J, body } = her;
  const { arm, lifted, holding } = hands;
  const { outside } = ground;
  let last = -1;
  let viewed: Cue<Look> | undefined;
  let trod: Cue<Tread> | undefined; // her last step in a dance
  let attends = -Infinity; // when she last had to do with the viewer

  // ---- what is asked now
  // The things in her hands, and what she draws.
  function takeThings(t: number, dt: number, asked: Asked) {
    const drawn = asks.drawings.now(t);
    // For both hands she puts away what she has in them.
    if (drawn && asked.left && asked.right) asks.drawings.stop(t);
    else if (drawn?.until === Infinity && holding.shown())
      drawn.until = t + shownFor;
    // Hands that meet have to be empty; afterwards she gets her things out again.
    const meet = sides.every((side) => asked[side]?.value.at?.on === "hand");
    const keep = {
      left: (!meet && asks.keeps.left.now(t)?.value) || undefined,
      right: (!meet && asks.keeps.right.now(t)?.value) || undefined,
    };
    holding.take(t, dt, asks.drawings.now(t), keep, arm);
    return drawn;
  }
  // From where a line wants her to be seen.
  function takeView(t: number) {
    const seenFrom = asks.views.now(t);
    if (seenFrom !== viewed && seenFrom) {
      view.look(t, seenFrom.value, ground.goesTo().yaw);
      if (seenFrom.value.side) ground.stays();
    }
    viewed = seenFrom;
  }
  // The hand that is to get to one of her legs, and to which.
  function reaches(asked: Asked): Record<"hand" | "leg", Side> | undefined {
    for (const hand of sides) {
      const bone = asked[hand]?.value.at?.bone ?? "";
      if (/LowerLeg|Foot/.test(bone))
        return { hand, leg: bone.startsWith("left") ? "left" : "right" };
    }
    return undefined;
  }
  function take(t: number, dt: number): Now {
    const asked = {
      left: asks.hands.left.now(t),
      right: asks.hands.right.now(t),
    };
    const pose = asks.bodies.now(t);
    const opens = carry.turns(t, pose);
    // Her head knows of a hand that goes up with the same line.
    posture.take(t, pose, asks.heads.now(t), lifted(asked));
    const drawn = takeThings(t, dt, asked);
    takeView(t);
    legs.reached(reaches(asked));
    // Her arms are planned for where she will be.
    legs.expect(carry.expects(pose));
    hands.take(t, asked);
    legs.expect();
    carry.risen(t);
    return { pose, drawn, opens };
  }

  // ---- her feet, her trunk and her head
  // Gives how far she is off the ground, and how far her shoulders are raised.
  function stand(t: number, dt: number, { pose, opens }: Now) {
    // Whom she talks with, or is to look at, she turns to in the end.
    const look = asks.looks.now(t) ?? holding.eyes();
    if (life.level > 0.01 || life.listening || look?.value.to === "you")
      attends = t;
    ground.regards(
      t,
      t - attends < 1.5 &&
        !opens &&
        !asks.treads.all(t).length &&
        !pose?.value.moves.length &&
        !holding.draws() &&
        !legs.lying() &&
        !legs.changing(),
    );
    const height = ground.frame(t, dt, carry.goes(t, pose), carry.dances(t));

    // The rest of her goes along with her feet, and her head with the beat.
    const tread = asks.treads.now(t);
    const has = ground.weights(t);
    const much = tread
      ? 1
      : ground.feet.left.lasts || ground.feet.right.lasts
        ? 0.45
        : 0;
    life.steps += (has.right - has.left - life.steps) * (1 - Math.exp(-8 * dt));
    life.along += (much - life.along) * (1 - Math.exp(-4 * dt));
    if (tread && tread !== trod) face.nod(tread.feel.size);
    trod = tread;
    const { raise } = posture.frame(t, dt, height, look);
    return { height, raise };
  }
  // The turn of each bone against the one that carries it.
  function boned(t: number, dt: number, raise: number) {
    const bones: Record<string, Quat> = {};
    const local = (name: string, parent: string) =>
      (bones[name] = mul(back(body[parent].q), body[name].q));
    bones.hips = body.hips.q;
    local("spine", "hips");
    local("chest", "spine");
    local("upperChest", "chest");
    local("neck", "upperChest");
    local("head", "neck");
    hands.move(t, dt, bones, raise);
    return bones;
  }

  return (t) => {
    const dt = last < 0 ? 1 / 60 : clamp(t - last, 0, 0.1);
    parts.now = t;
    last = t;
    const now = take(t, dt);
    const { height, raise } = stand(t, dt, now);
    const bones = boned(t, dt, raise);
    const held = holding.carried(t, dt, arm);
    if (now.drawn && holding.peeps(ground.own(view.viewer())))
      asks.report({
        ...{ id: now.drawn.id, what: "noticed" },
        why: "对方绕过来，看见你在画什么了",
      });
    for (const [name, q] of Object.entries(legs.turns)) bones[name] = q;

    const mixed = face.face(t, asks.faces.now(t), lifted());
    const gaze = face.gaze(
      t,
      holding.pen() ?? arm[lifted() > 0 ? "left" : "right"].at,
    );
    // From here on it is where she stands on the ground.
    const stands = ground.stands();
    const way = about([0, 1, 0], stands[2] * degree);
    bones.hips = mul(way, body.hips.q);
    return {
      bones,
      hips: sub(outside(body.hips.p), J.hips),
      ground: [stands[0], stands[1], stands[2]],
      picture: view.frame(t, sight.counts(height), sight.small()),
      gaze,
      lids: face.lids(t, gaze.up),
      shapes: Object.fromEntries(mixed.shapes),
      presets: Object.fromEntries(mixed.presets),
      mouth: life.level,
      weight: legs.weight(),
      rests: { ...legs.rests(), hands: hands.down(t) },
      held: held.map((h) => ({
        ...h,
        at: outside(h.at),
        turn: mul(way, h.turn),
      })),
    };
  };
}
