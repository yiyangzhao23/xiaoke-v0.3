// The turns, one after another: which one is going on, how one begins and ends, and
// how far her voice has been heard. Who begins one is not known here: the player
// does in ../player.ts, and she herself in ../asked.ts.
import type { Done, Mute } from "../../program/index.ts";
import type { FromOutput } from "../../sound/index.ts";
import type { Shared } from "../shared.ts";
import { createLines, type Lines } from "./lines.ts";
import { createPace } from "./pace.ts";
import { newTurn, type Turn } from "./turn.ts";
import { aside, createVoice, type Voice } from "./voice.ts";

export type Turns = {
  readonly lines: Lines;
  readonly voice: Voice;
  /** The one that is going on, or the last one. */
  now(): Turn | undefined;
  /**
   * A new one, in place of the one before. more: speech that may go on after a
   * pause, so the program decides whether it takes the open turn over.
   */
  begin(more?: boolean): Turn;
  /** Stops her in the middle of a word. */
  hush(): void;
  /** Sound of her voice, as it comes from the program. */
  take(bytes: ArrayBuffer): void;
  /** How far a clause has been heard. */
  heard(m: FromOutput & { type: "cursor" }): void;
  /** From here on the words of this turn are read, and her body goes on. */
  mute(t: Turn): void;
  /** Her voice does not come, only her words. */
  voiceless(t: Turn, m: Mute): void;
  /** The program has ended it. */
  end(t: Turn, m: Done): void;
  /** A new connection: they are counted anew. */
  recount(): void;
  /** The connection is gone, and the turn with it. */
  drop(): void;
  /** Nothing more of her is heard. */
  quiet(): void;
};

/** The turns of one talk. */
export function createTurns(shared: Shared): Turns {
  const { on, send, body, output, seen } = shared;
  let counter = 0;
  let turn: Turn | undefined;
  const pace = createPace();
  const lines = createLines(shared, pace, () => turn);
  const voice = createVoice(shared, lines, pace);

  function quiet() {
    if (turn) turn.later = [];
    output.post({ type: "stop" });
    body()?.level(0);
  }
  function mute(t: Turn) {
    t.silent = true;
    t.held = t.live = undefined;
    quiet();
    lines.rest(t);
  }
  const stop = () => {
    if (turn && !turn.done) send({ type: "stop", turn: turn.n });
  };

  return {
    ...{ lines, voice, mute, quiet },
    now: () => turn,
    begin(more = false) {
      const n = ++counter;
      quiet();
      lines.drawn(turn);
      if (!more) stop();
      turn = newTurn(n);
      output.post({ type: "turn" });
      return turn;
    },
    hush() {
      quiet();
      stop();
    },
    take(bytes) {
      const [n, clause] = new Uint32Array(bytes, 0, 2);
      if (turn?.n === n)
        voice.take(turn, clause, new Int16Array(bytes.slice(8)));
    },
    heard({ turn: n, clause, samples, starved, over, level }) {
      body()?.level(level);
      const t = turn;
      if (t?.n !== n) return;
      if (clause !== aside) {
        lines.sounds(t, clause);
        if (over) lines.heard(t, clause + 1);
      }
      t.starved = starved;
      if (clause !== aside) send({ type: "cursor", turn: n, clause, samples });
    },
    voiceless(t, { kind, model = "" }) {
      mute(t);
      on.voice({ kind, model });
    },
    end(t, { history, cut, reason }) {
      t.done = true;
      lines.drawn(t);
      if (cut) {
        t.lines = [];
        quiet();
      } else lines.rest(t);
      const { n, starved, transcript, nothing, failed } = t;
      seen.turns.push({ n, history, cut, reason, starved, transcript });
      on.ended({
        ...{ heard: transcript, said: history, reason, cut },
        ...{ silent: nothing, failed },
      });
    },
    recount: () => void (counter = 0),
    drop() {
      if (!turn || turn.done) return;
      turn.done = true;
      turn.lines = [];
      lines.drawn(turn);
    },
  };
}
