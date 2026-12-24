// A drawing that is still being written: the line so far comes again and again, and
// she draws what is there already.
import { drawsBy, parse, wholeOf } from "../../language/index.ts";
import type { Reading } from "../../score/index.ts";
import type { Drawn } from "../../arms/index.ts";
import type { Asks } from "../her/index.ts";

// Gives what takes the line so far, and whether more is coming.
export function createGrows(
  { drawings }: Asks,
  reads: (input: unknown) => Reading,
  play: (input: unknown) => void,
): (input: unknown, more: boolean) => void {
  let growing: { of: Drawn; also: string } | undefined;
  return (input, more) => {
    const raw = typeof input === "string" ? parse(input) : input;
    const svg = wholeOf(reads(raw).steps).draw;
    const others = Object.fromEntries(
      Object.entries((raw ?? {}) as Record<string, unknown>).filter(
        ([name]) => !drawsBy(name),
      ),
    );
    const also = JSON.stringify(others);
    if (!growing) {
      play(raw);
      const cue = svg ? drawings.last : undefined;
      if (cue) {
        growing = { of: cue.value, also };
        cue.value.more = more;
      }
    } else {
      if (svg) growing.of.svg = svg;
      growing.of.more = more;
      if (also !== growing.also) {
        if (Object.keys(others).length) play(others);
        growing.also = also;
      }
    }
    if (!more) growing = undefined;
  };
}
