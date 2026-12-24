// What the panel has been told so far. Each view makes its HTML of this.
import type { Request, Spent, Step } from "../program/index.ts";

/** How she and the page are at this moment, in lines of a name and a value. */
export type Now = Readonly<{ lines: [string, string][]; logs: string[] }>;

/** Everything there is to show. */
export type Seen = {
  readonly request: Request[];
  readonly step: Step[];
  readonly log: { at: number; text: string }[];
  readonly open: Set<number>; // the requests whose details are shown
  books?: Spent;
  now: Now;
};
