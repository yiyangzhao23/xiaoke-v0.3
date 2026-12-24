// One turn: something is said to her, or she begins by herself, and she answers.
// Here is only what is known of it. lines.ts, voice.ts and turns.ts change it.
import type { ToOutput } from "../../sound/index.ts";
import type { Failed } from "../events.ts";

/** What she wrote for her body and has not begun. */
export type Waiting = {
  clause: number; // the clause that follows it
  line: string;
  takes: number; // how long that clause has to wait for it, in ms
  more: boolean; // a drawing she is still writing
};

export type Turn = {
  readonly n: number;
  done: boolean;
  silent: boolean; // no voice from here on, her words are read
  readonly text: string[]; // her clauses
  transcript?: string; // what the player said
  failed?: Failed;
  starved?: number; // output quanta that waited for synthesis

  // ---- her body, see lines.ts
  lines: Waiting[];
  draws?: string; // the drawing under way, as far as it is written
  over: number; // so many clauses have been heard to the end
  busy?: number; // the clause that waits for a movement under way
  later: ToOutput[]; // its sound

  // ---- her voice, see voice.ts
  readonly pcm: Map<number, Int16Array[]>; // what came before it may play
  live?: number; // the clause playing while its synthesis streams in
  liveCount: number; // its samples so far
  held?: { open: boolean; chunks: Int16Array[] }; // the first clause, until its voice begins

  // ---- the player's voice, see ../player.ts
  spokeAt?: number; // the microphone was opened for it
  sound: boolean; // and something came
  nothing: boolean; // but not the least sound
};

/** A turn of which nothing is known yet. */
export const newTurn = (n: number): Turn => ({
  n,
  done: false,
  silent: false,
  text: [],
  lines: [],
  over: 0,
  later: [],
  pcm: new Map(),
  liveCount: 0,
  sound: false,
  nothing: false,
});
