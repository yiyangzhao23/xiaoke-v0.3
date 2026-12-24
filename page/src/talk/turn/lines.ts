// The lines of her body, in step with her words. What she writes is a sequence. A
// line for her body that goes along with words begins with the sound of the words
// after it. One that takes its own time begins when the words before it are over,
// and the words after it wait until it is over too. Her body says which is which.
import type { Body as BodyLine } from "../../program/index.ts";
import type { ToOutput } from "../../sound/index.ts";
import type { Shared } from "../shared.ts";
import type { Pace } from "./pace.ts";
import type { Turn } from "./turn.ts";

export type Lines = {
  /** She has written another line, or more of a drawing. */
  add(t: Turn, m: BodyLine): void;
  /** This clause is sounding now, so the lines before it begin. */
  sounds(t: Turn, clause: number): void;
  /** So many clauses have been heard to the end: goes on as far as it can. */
  heard(t: Turn, clauses: number): void;
  /** No more words will come to go along with. */
  rest(t: Turn): void;
  /** Nothing more comes of a drawing. */
  drawn(t?: Turn): void;
  /** Her voice, which may have to wait for her body. */
  speak(t: Turn, m: ToOutput): void;
  /** Shows her words, without those that still wait for a movement. */
  says(t: Turn): void;
};

/** Plays her lines. now gives the turn that is going on. */
export function createLines(
  { on, send, body, output, seen }: Shared,
  pace: Pace,
  now: () => Turn | undefined,
): Lines {
  // Whatever her body does, she goes on talking.
  function wrong(e: unknown) {
    send({ type: "pose", cannot: `她的身体出错了：${e}` });
    seen.errors.push(`body: ${e}`);
  }
  // The first of those that wait.
  function begins(t: Turn) {
    const first = t.lines.shift();
    if (!first) return;
    const { clause, line, more } = first;
    const words = t.text.slice(clause, t.lines[0]?.clause).join("");
    seen.lines.push(line);
    send({ type: "began", turn: t.n, clause, line });
    if (more) return draws(t, line, true);
    try {
      body()?.play(line, pace.lasts(words));
    } catch (e) {
      wrong(e);
    }
  }
  function draws(t: Turn, line: string, more: boolean) {
    t.draws = more ? line : undefined;
    try {
      body()?.grows()?.(line, more);
    } catch (e) {
      wrong(e);
    }
  }
  function sounds(t: Turn, clause: number) {
    while (t.lines.length && t.lines[0].clause <= clause) begins(t);
  }
  function takes(line: string, next?: string) {
    try {
      return 1000 * (body()?.takes(line, next) ?? 0);
    } catch {
      return 0; // play says what is wrong with it
    }
  }
  // Goes on with the sequence as far as it can go now.
  function goOn(t: Turn) {
    if (t !== now() || t.busy !== undefined) return;
    const next = t.lines.findIndex((l) => l.takes);
    if (next >= 0 && t.lines[next].clause <= t.over) {
      for (let i = 0; i < next; i++) begins(t);
      const { clause, takes } = t.lines[0];
      t.busy = clause;
      begins(t);
      setTimeout(() => {
        t.busy = undefined;
        goOn(t);
      }, takes);
      return;
    }
    // A drawing goes along with no words yet: they come when it is written.
    const drawing = t.lines.findIndex((l) => l.more);
    if (drawing >= 0 && t.lines[drawing].clause <= t.over)
      for (let i = 0; i <= drawing; i++) begins(t);
    if (t.over === Infinity) sounds(t, Infinity);
    for (const m of t.later.splice(0)) output.post(m);
    says(t);
  }
  function says(t: Turn) {
    const until = t.busy ?? t.lines.find((l) => l.takes)?.clause;
    const text = t.text.slice(0, until).join("");
    if (text) on.saying(text);
  }

  return {
    add(t, { clause, line, more = false }) {
      if (more && !body()?.grows()) return;
      if (t.draws !== undefined) return draws(t, line, more);
      const last = t.lines.at(-1);
      if (last?.more) {
        last.line = line;
        last.more = more;
        last.takes = more ? 0 : takes(line);
        return goOn(t);
      }
      // Right after another line, with no words between: that one may have to
      // be over first.
      if (last?.clause === clause) last.takes = takes(last.line, line);
      t.lines.push({ clause, line, more, takes: more ? 0 : takes(line) });
      goOn(t);
    },
    sounds,
    heard(t, clauses) {
      t.over = Math.max(t.over, clauses);
      goOn(t);
    },
    rest(t) {
      t.over = Infinity;
      goOn(t);
    },
    drawn(t) {
      if (t?.draws !== undefined) draws(t, t.draws, false);
    },
    speak(t, m) {
      if (t.busy === undefined) output.post(m);
      else t.later.push(m);
    },
    says,
  };
}
