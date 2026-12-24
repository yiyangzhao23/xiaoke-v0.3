// What every part of a talk is given. Only types.
import type { Body } from "../avatar/index.ts";
import type { FromPage } from "../program/index.ts";
import type { Output } from "../sound/index.ts";
import type { TalkEvents } from "./events.ts";
import type { Seen } from "./checks/index.ts";

export type Shared = {
  /** Tells the page. */
  readonly on: TalkEvents;
  /** Tells the program. */
  send(m: FromPage): void;
  /** Her body, once she is there. */
  body(): Body | undefined;
  /** What is heard of her. */
  readonly output: Output;
  /** For the checks. */
  readonly seen: Seen;
};
