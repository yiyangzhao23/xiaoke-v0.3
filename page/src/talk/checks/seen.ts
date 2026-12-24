// What the checks and the developer's panel read of a talk. Nothing here is shown
// to the player or stored.
import type { Act, Doing } from "../../program/index.ts";

export type Seen = {
  state: Doing;
  states: Doing[];
  connected: boolean;
  turns: {
    n: number;
    history: string;
    cut: boolean;
    reason: string;
    starved?: number;
    transcript?: string;
  }[];
  logs: string[];
  micAt: number; // when the microphone was opened
  /** From the last loud sound at the microphone to her first in the output. */
  waits: { turn: number; ms: number }[];
  /** The same, to her saying that she is looking. */
  looks: { turn: number; ms: number }[];
  errors: string[];
  acts: string[];
  act?: Omit<Act, "picture">; // the last message
  lines: string[]; // what her body was given to do
  sending: Promise<void>; // resolves when saved sound is out: see saved.ts
};

export const createSeen = (): Seen => ({
  state: "idle",
  states: [],
  connected: false,
  turns: [],
  logs: [],
  micAt: 0,
  waits: [],
  looks: [],
  errors: [],
  acts: [],
  act: undefined,
  lines: [],
  sending: Promise.resolve(),
});
