// Her voice, clause by clause: the samples come first or while a clause is already
// playing, and the program says when a clause may be heard. The processor that plays
// them is in sound/; that a clause may have to wait for her body is in lines.ts.
import type { Length, Play } from "../../program/index.ts";
import type { Samples } from "../../sound/index.ts";
import type { Shared } from "../shared.ts";
import type { Lines } from "./lines.ts";
import type { Pace } from "./pace.ts";
import type { Turn } from "./turn.ts";

/** The number of sound that is no part of an answer; the program has the same. */
export const aside = 0xffffffff;

// Lead-in silence is skipped up to 30 ms before the first sample at or
// above 0.01; skipped samples count as presented. The clause starts once
// 100 ms of voice has arrived, or at its end. A clause with no voice in its
// first 0.5 s plays as it is.
const keepLead = 720,
  maxLead = 12000,
  // Voice in hand before an open clause starts, so a synthesizer that
  // streams barely faster than real time does not starve it.
  ahead = 2400;

export type Voice = {
  /** Samples of a clause: the turn, the clause, then PCM16. */
  take(t: Turn, clause: number, samples: Int16Array): void;
  /** A clause may be heard. */
  play(t: Turn, m: Play): void;
  /** All of an open clause is there. */
  length(t: Turn, m: Length): void;
  /** Plays at once what is no part of the answer. */
  aside(t: Turn): void;
};

function float(samples: Int16Array): Samples {
  const f = new Float32Array(samples.length);
  for (let i = 0; i < f.length; i++) f[i] = samples[i] / 32768;
  return f;
}
function joined(chunks: readonly Int16Array[]): Int16Array {
  const out = new Int16Array(chunks.reduce((s, c) => s + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** Plays what comes of her voice. */
export function createVoice(
  { on, output, seen }: Shared,
  lines: Lines,
  pace: Pace,
): Voice {
  // What has come of a clause; it is given only once.
  function kept(t: Turn, clause: number) {
    const samples = joined(t.pcm.get(clause) ?? []);
    t.pcm.delete(clause);
    return samples;
  }
  // The first clause is held until its voice begins; then the synthesizer's
  // lead-in silence is skipped. end: no more of it comes.
  function start(t: Turn, end: boolean) {
    if (!t.held) return;
    const { open, chunks } = t.held;
    const all = joined(chunks);
    const voice = all.findIndex((v) => v > 327 || v < -327);
    const waiting =
      voice < 0 ? all.length < maxLead : all.length - voice < ahead;
    if (waiting && !end) {
      t.held.chunks = [all];
      return;
    }
    t.held = undefined;
    const skip = voice < 0 ? 0 : Math.max(0, voice - keepLead);
    const audio = float(all.subarray(skip));
    lines.speak(t, { type: "play", turn: t.n, clause: 0, audio, open, skip });
  }
  const short = (clause: number, is: number, told: number) =>
    seen.errors.push(`clause ${clause} length ${is} != ${told}`);

  return {
    take(t, clause, samples) {
      if (t.silent) return;
      if (t.live !== clause) {
        const list = t.pcm.get(clause) ?? [];
        list.push(samples);
        t.pcm.set(clause, list);
        return;
      }
      t.liveCount += samples.length;
      if (t.held) {
        t.held.chunks.push(samples);
        return start(t, false);
      }
      // The clause is already playing: its samples go straight to output.
      const audio = float(samples);
      lines.speak(t, { type: "more", turn: t.n, clause, audio });
    },
    play(t, { clause, samples: told }) {
      if (t.silent) return;
      on.voice();
      const samples = kept(t, clause);
      const open = told === -1;
      if (open) {
        t.live = clause;
        t.liveCount = samples.length;
      } else pace.learn(t.text[clause], samples.length);
      if (!open && samples.length !== told) {
        short(clause, samples.length, told);
        return;
      }
      if (clause === 0) {
        t.held = { open, chunks: [samples] };
        return start(t, !open);
      }
      const audio = float(samples);
      lines.speak(t, { type: "play", turn: t.n, clause, audio, open });
    },
    length(t, { clause, samples }) {
      if (t.live !== clause) return;
      if (t.held) start(t, true);
      t.live = undefined;
      if (t.liveCount !== samples) short(clause, t.liveCount, samples);
      lines.speak(t, { type: "length", turn: t.n, clause, samples });
      pace.learn(t.text[clause], samples);
    },
    aside(t) {
      const samples = kept(t, aside);
      if (!samples.length) return;
      output.post({
        ...{ type: "play", turn: t.n, clause: aside },
        ...{ audio: float(samples), aside: true },
      });
    },
  };
}
