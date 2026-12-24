// The sound of the page, in the browser's own audio thread: one processor that
// plays clauses in order and says how far they were heard (what it is told and
// says is typed in output.ts), and one that hands the microphone to the page as
// PCM16, 40 ms at a time. It is loaded as it is, so it stays plain JavaScript.

// A clause may start before all of it is there: it plays what has arrived and
// waits, silent, for more until its length is known.
class ClauseOutput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.at = 0;
    this.quanta = 0;
    this.sum = 0;
    this.heard = false;
    // Quanta that ran short while a started clause waited for samples.
    this.starved = 0;
    // The last 100 ms of a clause that was cut off, fading out.
    this.tail = new Float32Array(0);
    this.port.onmessage = ({ data }) => {
      if (data.type === "play")
        this.queue.push({
          turn: data.turn,
          clause: data.clause,
          chunks: [data.audio],
          // Skipped lead-in counts as presented.
          skip: data.skip ?? 0,
          length: data.open ? -1 : (data.skip ?? 0) + data.audio.length,
          aside: !!data.aside, // no part of the answer
          ci: 0,
          co: 0,
        });
      else if (data.type === "more" || data.type === "length") {
        const c = this.queue.find(
          (q) => q.turn === data.turn && q.clause === data.clause,
        );
        if (!c) return;
        if (data.type === "more") c.chunks.push(data.audio);
        else c.length = data.samples;
      } else if (data.type === "stop") {
        // Report how far the current clause got, then drop everything.
        const c = this.queue[0];
        if (c) this.report(c, false);
        if (c?.begun) this.tail = this.fading(c);
        this.queue = [];
        this.at = 0;
        this.port.postMessage({ type: "stopped" });
      } else if (data.type === "turn") {
        this.heard = false;
        this.starved = 0;
      }
    };
  }
  // What would have played next, going down to nothing over 100 ms, so that
  // being cut off is no click and no scrap of a word.
  fading(c) {
    const out = new Float32Array(Math.round(sampleRate / 10));
    let i = 0;
    for (
      let k = c.ci, from = c.co;
      k < c.chunks.length && i < out.length;
      k++
    ) {
      const part = c.chunks[k].subarray(from, from + out.length - i);
      out.set(part, i);
      i += part.length;
      from = 0;
    }
    for (let k = 0; k < out.length; k++) out[k] *= (1 - k / out.length) ** 2;
    return out;
  }
  // over: all of it has been heard.
  report(c, level, over = false) {
    this.port.postMessage({
      type: "cursor",
      turn: c.turn,
      clause: c.clause,
      samples: this.at,
      starved: this.starved,
      over,
      level: level ? Math.sqrt(this.sum / Math.max(1, this.quanta * 128)) : 0,
    });
    this.sum = 0;
    this.quanta = 0;
  }
  process(_, outputs) {
    const out = outputs[0][0];
    if (this.tail.length) {
      // Nothing new starts before the old has faded.
      out.set(this.tail.subarray(0, out.length));
      this.tail = this.tail.subarray(out.length);
      return true;
    }
    const c = this.queue[0];
    if (!c) return true;
    if (!c.begun) {
      c.begun = true;
      this.at = c.skip;
    }
    let i = 0;
    while (i < out.length && c.ci < c.chunks.length) {
      const chunk = c.chunks[c.ci];
      const n = Math.min(out.length - i, chunk.length - c.co);
      for (let k = 0; k < n; k++) {
        const v = chunk[c.co + k];
        out[i + k] = v;
        this.sum += v * v;
        if (c.aside && !c.loud && Math.abs(v) > 0.01) {
          c.loud = true;
          this.port.postMessage({ type: "aside", turn: c.turn });
        }
        if (!c.aside && !this.heard && Math.abs(v) > 0.01) {
          this.heard = true;
          this.port.postMessage({ type: "audible", turn: c.turn });
        }
      }
      i += n;
      c.co += n;
      if (c.co === chunk.length) {
        c.ci++;
        c.co = 0;
      }
    }
    this.at += i;
    this.quanta++;
    if (this.at === c.length) {
      this.report(c, true, true);
      this.queue.shift();
      this.at = 0;
      return true;
    }
    if (i < out.length && this.at > 0) this.starved++;
    if (this.quanta === 8) this.report(c, true);
    return true;
  }
}

class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Int16Array(Math.round(sampleRate / 25));
    this.n = 0;
    this.sum = 0;
  }
  process(inputs) {
    const input = inputs[0][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i++) {
      const v = Math.max(-1, Math.min(1, input[i]));
      this.sum += v * v;
      this.buffer[this.n++] = Math.round(v * 32767);
      if (this.n === this.buffer.length) {
        // The transfer below empties pcm, so size the next buffer first.
        const pcm = this.buffer;
        this.buffer = new Int16Array(pcm.length);
        this.port.postMessage(
          { pcm, level: Math.sqrt(this.sum / pcm.length) },
          [pcm.buffer],
        );
        this.n = 0;
        this.sum = 0;
      }
    }
    return true;
  }
}

registerProcessor("clause-output", ClauseOutput);
registerProcessor("mic-capture", Capture);
