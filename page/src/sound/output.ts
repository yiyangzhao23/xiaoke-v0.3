// The way out: the sound of the page, and the processor in worklet.js that plays
// her clauses one after the other. What a clause is, and when it may be heard, is
// not known here: see talk/turn/.
import audioWorklet from "./worklet.js?url";

/** Sound as it is played, from -1 to 1, 24000 to a second. */
export type Samples = Float32Array<ArrayBuffer>;

/** What the processor is told. */
export type ToOutput =
  | {
      type: "play";
      turn: number;
      clause: number;
      audio: Samples;
      open?: boolean; // more of it will come
      skip?: number; // so many samples before it were left out
      aside?: boolean; // no part of the answer
    }
  | { type: "more"; turn: number; clause: number; audio: Samples }
  // All of an open clause is there: so long it is.
  | { type: "length"; turn: number; clause: number; samples: number }
  | { type: "stop" }
  | { type: "turn" }; // a new one begins

/** What the processor says. */
export type FromOutput =
  | {
      type: "cursor"; // how far a clause has been heard
      turn: number;
      clause: number;
      samples: number;
      starved: number; // quanta that waited for sound
      over: boolean; // all of it has been heard
      level: number; // how loud it is
    }
  | { type: "audible"; turn: number } // the first sound of an answer
  | { type: "aside"; turn: number } // the first sound of what is no part of it
  | { type: "stopped" };

export type Output = {
  /** The sound of the page, made at the first call. The player must have pressed something. */
  audio(): Promise<AudioContext>;
  /** The same, if it is there already. */
  context(): AudioContext | undefined;
  /** Tells the processor. The sound in it is given away and cannot be used again. */
  post(m: ToOutput): void;
  /** How loud everything is: 1 is as it comes. */
  volume(v: number): void;
};

/** The output of the page. told gets what its processor says. */
export function createOutput(told: (m: FromOutput) => void): Output {
  let ctx: AudioContext | undefined;
  let processor: AudioWorkletNode | undefined;
  let loudness: GainNode | undefined;
  let volume = 1;
  let making: Promise<AudioContext> | undefined;
  // What was to be played before there was an output waits for it.
  const early: ToOutput[] = [];

  function post(m: ToOutput) {
    if (processor)
      processor.port.postMessage(m, "audio" in m ? [m.audio.buffer] : []);
    else if (m.type === "stop") early.length = 0;
    else early.push(m);
  }
  async function make() {
    const c = new AudioContext({
      sampleRate: 24000,
      latencyHint: "interactive",
    });
    await c.audioWorklet.addModule(audioWorklet);
    processor = new AudioWorkletNode(c, "clause-output", {
      numberOfInputs: 0,
      outputChannelCount: [1],
    });
    loudness = new GainNode(c, { gain: volume });
    processor.connect(loudness).connect(c.destination);
    processor.port.onmessage = ({ data }: MessageEvent<FromOutput>) =>
      told(data);
    for (const m of early.splice(0)) post(m);
    return (ctx = c);
  }

  return {
    async audio() {
      making ??= make();
      const c = await making;
      await c.resume();
      return c;
    },
    context: () => ctx,
    post,
    volume(v) {
      volume = v;
      if (loudness) loudness.gain.value = v;
    },
  };
}
