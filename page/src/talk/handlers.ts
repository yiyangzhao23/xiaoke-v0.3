// What happens at each message of the program: one entry for each type, and the
// compiler says if one is missing. The types are in program/messages.ts.
import type { Learnt } from "@xiaoke/body";
import type { ToPage } from "../program/index.ts";
import type { Asked } from "./asked.ts";
import type { Player } from "./player.ts";
import type { Shared } from "./shared.ts";
import type { Standing } from "./standing.ts";
import type { Turn, Turns } from "./turn/index.ts";

type Kinds = { [M in ToPage as M["type"]]: M };
type Handlers = { readonly [K in keyof Kinds]: (m: Kinds[K]) => void };

/** The parts of a talk that messages go to. */
export type Parts = {
  readonly turns: Turns;
  readonly player: Player;
  readonly asked: Asked;
  readonly standing: Standing;
};

/** Gives what is done with a message. */
export function createHandlers(
  { on, seen }: Shared,
  { turns, player, asked, standing }: Parts,
): (m: ToPage) => void {
  const { lines, voice } = turns;
  // Only for the turn that is going on: what comes late for another is left out.
  const inTurn =
    <M extends { turn: number }>(act: (t: Turn, m: M) => void) =>
    (m: M) => {
      const t = turns.now();
      if (t && m.turn === t.n) act(t, m);
    };

  const handlers: Handlers = {
    // ---- a turn --------------------------------------------------------------
    transcript: inTurn((t, { text, whole }) => {
      t.transcript = text;
      on.heard(text, whole);
    }),
    clause: inTurn((t, { clause, text }) => {
      t.text[clause] = text;
      lines.says(t);
    }),
    play: inTurn(voice.play),
    length: inTurn(voice.length),
    mute: inTurn(turns.voiceless),
    aside: inTurn((t) => {
      lines.sounds(t, Infinity); // she turns to the window now
      voice.aside(t);
    }),
    body: inTurn(lines.add),
    wordless: inTurn(lines.rest),
    hint: inTurn((t) => {
      if (t.done) on.hint();
    }),
    error: inTurn((t, { kind, op, model = "" }) => {
      seen.errors.push(kind);
      t.failed = { kind, op, model };
    }),
    done: inTurn(turns.end),
    again: ({ text }) => on.again(text),

    // ---- she and the program -------------------------------------------------
    state({ state }) {
      seen.state = state;
      seen.states.push(state);
      on.state(state);
    },
    speech: (m) => player.ears.speech(m.on, !!m.unable),
    urge: ({ line }) => asked.urge(line),
    near: () => on.near(),
    capped: () => on.capped(),
    refused: ({ model }) => on.refused(model),
    recording: ({ where }) => on.record(where),
    panel: standing.events,

    // ---- what she sees and does ----------------------------------------------
    look: (m) => void asked.look(m),
    sight: ({ black }) => on.sight(black),
    act(m) {
      seen.acts.push(m.state);
      const { picture: _picture, ...rest } = m;
      seen.act = rest;
      on.act(m);
    },
    held: (m) => on.held(m.on),
    waits: ({ waits }) => on.waits(waits),
    browse: ({ id, url }) => on.browse(id, url),

    // ---- her body ------------------------------------------------------------
    mirror: (m) => void asked.mirror(m),
    practise: (m) => void asked.practise(m),
    tries: asked.tries,
    // Each is an object: the program has read it before it kept it.
    book: ({ moves }) => on.book(moves as Learnt),
  };
  // A type that this page does not know is left out.
  function give<K extends keyof Kinds>(type: K, m: Kinds[K]) {
    handlers[type]?.(m);
  }
  return (m) => give(m.type, m);
}
