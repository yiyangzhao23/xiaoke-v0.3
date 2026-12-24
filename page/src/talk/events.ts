// What a talk tells the page while it goes on, and what it asks of the page. Only
// types: main.ts answers them.
import type { Learnt } from "@xiaoke/body";
import type { Act, Doing, Failure, Wait } from "../program/index.ts";
import type { Trouble } from "../sound/index.ts";

/** What went wrong with an answer. */
export type Failed = {
  readonly kind: Failure;
  readonly op: string;
  readonly model: string;
};

export type Ended = {
  heard?: string; // what the player said
  said: string; // as much of hers as was played
  reason: string;
  cut: boolean;
  silent: boolean; // the player spoke, and not the least sound came
  failed?: Failed;
};

export type TalkEvents = {
  // ---- the program -----------------------------------------------------------
  /** taken: another page has her now. */
  open(on: boolean, taken: boolean): void;
  state(s: Doing): void;
  /** The hour's limit is near. */
  near(): void;
  /** And reached. */
  capped(): void;
  /** The account may not use this model. */
  refused(model: string): void;
  /** The talk is being kept in this file. */
  record(where: string): void;

  // ---- a turn ----------------------------------------------------------------
  /** What the player said. whole: said again in full. */
  heard(text: string, whole: boolean): void;
  saying(text: string): void;
  ended(e: Ended): void;
  /** No answer came in time. */
  again(question: string): void;
  /** The last answer was only a hint. */
  hint(): void;
  /** Her voice comes, or what keeps it away. */
  voice(lost?: { kind: Failure; model: string }): void;

  // ---- the microphone --------------------------------------------------------
  micLost(what: Trouble): void;
  /** The microphone was away while the player spoke. */
  missed(): void;
  /** The one in use. instead: the one asked for gives no sound. */
  microphone(name?: string, instead?: boolean): void;
  /** Those there are. */
  microphones(names: string[]): void;
  /** Every 40 ms while it is open. */
  loud(rms: number): void;

  // ---- what she sees and does ------------------------------------------------
  /** The shared window is black, or no longer. */
  sight(black: boolean): void;
  act(a: Act): void;
  /** The player speaks, so her hands wait. */
  held(yes: boolean): void;
  /** What she is waiting for, the whole list. */
  waits(all: Wait[]): void;
  /** May she open this page? Without one: no longer. */
  browse(id?: number, url?: string): void;
  /** What she has learnt, all of it. */
  book(moves: Learnt): void;

  // ---- what it asks ----------------------------------------------------------
  /** May she speak up by herself right now? */
  quiet(): boolean;
  /** The shared window or the player's camera as it is now, all of it or a part. */
  fresh(
    of: "window" | "camera",
    part?: number[],
    small?: boolean,
  ): Promise<Uint8Array>;
};
