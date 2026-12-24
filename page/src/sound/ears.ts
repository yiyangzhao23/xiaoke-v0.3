// Listening by herself. The page only judges whether the room is quiet, and
// sends nothing while it is; Go says when somebody starts and stops speaking.
// Headphones only: speaker echo is not cancelled well enough to be trusted. The
// microphone itself is in microphone.ts.

/** What it needs of the page, and what it asks for. */
export type EarsLinks = {
  rate(): number | undefined; // undefined: there is no sound yet
  micOpen(): boolean;
  talking(): number; // the turn that has the microphone, or 0
  start(more: boolean): void; // more: it may go on after a pause
  end(): void;
  detect(rate: number): void; // Go is to say who speaks; 0: no longer
  packet(turn: number, samples: Int16Array): void; // 0: no turn's, for Go to judge
  log(text: string): void;
};

export type Ears = {
  /** She listens by herself, or no longer. */
  listen(yes: boolean): void;
  /** The button has been pressed: everything from now on is for its turn. */
  pressed(): void;
  /** The turn of that press begins. Says whether there has been the least sound. */
  hold(): boolean;
  /** Nothing comes of the press. */
  forget(): void;
  /** The button has been let go. */
  letGo(): void;
  /** What Go says of the last packets. */
  speech(yes: boolean, unable: boolean): void;
  /** Every 40 ms of the microphone, also while the player holds the button. */
  take(samples: Int16Array, rms: number, at: number): void;
  /** A new conversation has to be told again. */
  connected(): void;
  /** Somebody may be speaking just now. */
  near(): boolean;
  /** When there was the last loud sound, as performance.now() has it. */
  lastLoud(): number;
};

/** The ears of the page. take gives them every sound of the microphone. */
export function createEars(to: EarsLinks): Ears {
  const recent: Int16Array[] = []; // the last 2.4 s
  let hearing = false, // she listens by herself
    room = 0.01, // how loud the quiet room is
    near = 0, // packets still to send after the last sound
    begun = 0, // packets since the first sound after 800 ms of quiet
    detects = false,
    since = 0, // packets since a turn last had the microphone
    still = 0, // packets since the last sound
    spoken = 0, // the turn in which there has been a sound
    leaving = 0, // the turn whose button has been let go
    pressedAt = 0,
    // What came since the button was pressed, while its turn waits for the
    // microphone.
    kept: { samples: Int16Array; rms: number; sound: boolean }[] | undefined,
    lastLoud = 0;
  function detect(yes: boolean) {
    detects = yes;
    near = 0;
    recent.length = 0;
    to.detect((yes && to.rate()) || 0);
  }
  function listen(yes: boolean) {
    if (yes === hearing || (yes && !to.micOpen())) return;
    hearing = yes;
    if (to.rate()) detect(yes);
    if (!yes) to.end();
  }
  function speech(yes: boolean, unable: boolean) {
    if (unable) {
      detects = false; // go by loudness, below
      return;
    }
    if (!detects) return;
    if (!yes) {
      to.log(`speech ended ${Math.round(performance.now() - lastLoud)} ms ago`);
      return to.end();
    }
    if (to.talking()) return;
    begin(true);
  }
  // A turn from 200 ms before the sound began, and at least the last 800 ms: a
  // soft beginning, such as a laugh, is known for speech only when louder words
  // follow. Not what the turn before already has.
  function begin(more: boolean) {
    const back = Math.min(since, Math.max(20, begun + 5));
    to.start(more);
    for (const s of back ? recent.slice(-back) : []) to.packet(to.talking(), s);
  }
  // Everything from now on is for the turn of this press, also
  // if the microphone has to be opened first.
  function pressed() {
    kept = [];
    pressedAt = performance.now();
  }
  function hold() {
    const before = kept ?? [];
    kept = undefined;
    to.start(false);
    const turn = to.talking();
    if (!turn) return false;
    for (const { samples, sound } of before) {
      to.packet(turn, samples);
      if (sound) spoken = turn;
    }
    return before.some(({ rms }) => rms > 0);
  }
  // A wireless microphone is behind by a part of a
  // word or more: what still comes belongs to the turn, until it has been quiet
  // for 120 ms, and 400 ms at the most. A turn without any sound waits as long:
  // its one short word may still be on the way.
  const said = (turn: number) => still >= 3 && spoken === turn;
  function letGo() {
    const turn = to.talking();
    if (!turn || leaving === turn) return;
    if (said(turn)) return to.end();
    leaving = turn;
    setTimeout(
      () => leaving === turn && to.talking() === turn && to.end(),
      400,
    );
  }
  function overheard(samples: Int16Array, sound: boolean) {
    since = to.talking() ? 0 : since + 1;
    recent.push(samples);
    if (recent.length > 60) recent.shift();
    begun++;
    if (sound) {
      if (near < 20) begun = 1;
      if (!near && detects)
        for (const s of recent.slice(-20, -1)) to.packet(0, s);
      near = 40;
    }
    if (near) {
      near--;
      if (detects) to.packet(0, samples);
    }
  }
  // Without the detector: by loudness.
  let loud = 0,
    quiet = 0;
  function take(samples: Int16Array, rms: number, at: number) {
    if (rms > 0.01) lastLoud = performance.now();
    room = Math.min(room * 1.003, Math.max(rms, 0.0005));
    const sound = rms > Math.max(0.002, room * 2.5);
    still = sound ? 0 : still + 1;
    if (at >= pressedAt) kept?.push({ samples, rms, sound });
    if (hearing) overheard(samples, sound);
    if (to.talking()) {
      to.packet(to.talking(), samples);
      if (sound) spoken = to.talking();
      if (leaving === to.talking() && said(leaving)) return to.end();
      if (hearing && !detects) {
        quiet = rms < 0.01 ? quiet + 1 : 0;
        if (quiet >= 20) to.end();
      }
      return;
    }
    if (!hearing || detects) return;
    loud = rms > 0.025 ? loud + 1 : 0;
    if (loud >= 3) {
      loud = quiet = 0;
      begin(false);
    }
  }

  return {
    listen,
    pressed,
    hold,
    forget: () => void (kept = undefined),
    letGo,
    speech,
    take,
    connected() {
      spoken = leaving = 0; // turns are counted anew
      if (hearing && to.rate()) detect(true);
    },
    near: () => detects && near > 0,
    lastLoud: () => lastLoud,
  };
}
