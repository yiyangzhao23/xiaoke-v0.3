// The player's side: writing to her, the microphone, and the turns that are spoken,
// with the button or without. Which sounds are speech is judged in sound/ears.ts.
import {
  createEars,
  createMicrophone,
  type Ears,
  type Microphone,
} from "../sound/index.ts";
import type { Shared } from "./shared.ts";
import type { Turns } from "./turn/index.ts";

export type Player = {
  readonly mic: Microphone;
  readonly ears: Ears;
  /** Writes to her. */
  text(text: string): void;
  /** The turn of the button that was pressed begins. */
  startTalk(): void;
  /** Closes the microphone, and what is being said ends. */
  closeMic(): void;
  /** Whether the player is speaking, or may be. */
  speaks(): boolean;
  /** The turn whose microphone was open is gone. */
  drop(): void;
};

/** packet sends some sound of a turn; 0 is no turn's. */
export function createPlayer(
  { on, send, body, output, seen }: Shared,
  turns: Turns,
  packet: (n: number, samples: Int16Array) => void,
): Player {
  let talking = 0; // turn whose microphone is open

  function startTalk(more: boolean) {
    if (!more) endTalk(); // pressed again while the last words still came
    const ctx = output.context();
    if (!seen.connected || !ctx || !mic.isOpen() || talking) return;
    const turn = turns.begin(more);
    talking = turn.n;
    turn.spokeAt = performance.now();
    body()?.listening(true);
    send({ type: "talk", turn: turn.n, rate: ctx.sampleRate, more });
  }
  function endTalk() {
    if (!talking) return;
    const turn = turns.now();
    if (turn?.spokeAt && !turn.sound)
      turn.nothing = performance.now() - turn.spokeAt > 1000; // not a mere tap
    send({ type: "endpoint", turn: talking });
    talking = 0;
    body()?.listening(false);
  }
  const mic: Microphone = createMicrophone({
    audio: output.audio,
    heard(samples, rms, at) {
      on.loud(rms);
      const turn = turns.now();
      if (talking && rms > 0 && turn) turn.sound = true;
      ears.take(samples, rms, at);
    },
    gap() {
      if (!talking) return;
      // Half a sentence would be taken for the whole.
      send({ type: "stop", turn: talking });
      talking = 0;
      body()?.listening(false);
      on.missed();
    },
    opened(name, why, instead) {
      seen.micAt = performance.now();
      const all = why + (instead ? ", in place of the one asked for" : "");
      send({ type: "microphone", name, why: all });
      on.microphone(name, instead);
    },
    list: on.microphones,
    failed(what, why) {
      send({ type: "microphone", why: `${what}: ${why}` });
      ears.listen(false);
      endTalk();
      on.microphone(undefined);
      on.micLost(what);
    },
  });
  const ears: Ears = createEars({
    rate: () => output.context()?.sampleRate,
    micOpen: mic.isOpen,
    talking: () => talking,
    start: startTalk,
    end: endTalk,
    detect: (rate) => send({ type: "listen", rate }),
    packet,
    log: (text) => seen.logs.push(text),
  });

  return {
    ...{ mic, ears },
    text(text) {
      text = text.trim();
      if (!text || !seen.connected) return;
      void output.audio();
      send({ type: "text", turn: turns.begin().n, text });
    },
    startTalk() {
      const heard = ears.hold();
      const turn = turns.now();
      if (heard && turn) turn.sound = true;
    },
    closeMic() {
      ears.listen(false);
      endTalk();
      mic.close();
      on.microphone(undefined);
    },
    speaks: () => !!talking || ears.near(),
    drop: () => void (talking = 0),
  };
}
