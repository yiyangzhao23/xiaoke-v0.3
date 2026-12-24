// The microphone in use. It comes and goes: headphones are taken off, a phone
// that lent its microphone leaves, the computer falls asleep. So this knows at
// every moment whether anything is heard, and opens it anew when nothing is. The
// devices are in devices.ts, one that is open in line.ts, and the search for one
// that gives sound in search.ts.
import { inputs, markOf, namesOf } from "./devices.ts";
import {
  closeLine,
  delivers,
  type Line,
  type LineEvents,
  type Trouble,
} from "./line.ts";
import { giving, openAsked } from "./search.ts";

export type MicrophoneEvents = {
  audio(): Promise<AudioContext>;
  // at: when it came. While one is being opened, its sound is kept, and given
  // as soon as it is in use.
  heard(samples: Int16Array, rms: number, at: number): void;
  // Sound was missing for a while: what was said meanwhile is lost.
  gap(): void;
  // Another one is in use, or the same one again; instead: the one asked for
  // gives nothing, so this is not it. why is for the record.
  opened(name: string, why: string, instead: boolean): void;
  // Those there are now, by name.
  list(names: string[]): void;
  // It could not be had, after several tries. A change of devices or the
  // player's own press tries again.
  failed(what: Trouble, why: string): void;
};

const look = 500, // ms between two looks at how it is
  noPackets = 1500, // sound comes every 40 ms
  muted = 1000,
  // Some computers send zeros while a room is quiet, so this is only a
  // suspicion: it is tried once, and never again with a microphone that has
  // come back from it by itself.
  onlyZeros = 5000,
  zeros = "only zeros",
  tryAfter = [0, 1000, 4000, 15000];

export type Microphone = {
  /** Opens it, if it is not. Rejects like getUserMedia. */
  open(): Promise<void>;
  /** Opens it anew because nothing was heard, and says whether anything is now. */
  again(): Promise<boolean>;
  close(): void;
  /** The player's own, by name; "" is the system's. */
  choose(name: string): void;
  isOpen(): boolean;
  /** Whether sound comes from it at this moment. */
  hears(): boolean;
};

/** The microphone of the page. It is closed until somebody opens it. */
export function createMicrophone(on: MicrophoneEvents): Microphone {
  let wanted = false;
  let line: Line | undefined;
  let system = ""; // what usual() said when it was opened
  let choice = ""; // the player's own, by name; "": the system's
  let opening: Promise<boolean> | undefined;
  let tries = 0;
  let timer = 0;
  const quietByNature = new Set<string>();

  // The one that should be in use. When this changes, it is time to look again.
  async function usual() {
    const all = await inputs();
    on.list(namesOf(all));
    return markOf(all, choice);
  }
  const events: LineEvents = {
    packet,
    ended: (l) => void (l === line && repair("it ended")),
  };

  // Opens the one asked for. If nothing comes from it, the others are tried in turn.
  // The new one is there before the old one goes, so that a change loses
  // nothing. Says whether sound comes.
  function open(why: string, zerosToo = true): Promise<boolean> {
    return (opening ??= (async () => {
      let first: Line | undefined;
      try {
        const c = await on.audio();
        first = await openAsked(c, () => choice, events);
        let next = await giving(c, first, { zerosToo, quietByNature }, events);
        // Without any, the first stays open: it may come back. All were tried
        // now, so its zeros are no reason to begin again.
        const silent = !next && zerosToo && delivers(first);
        if (silent) next = first;
        const taken = next ?? first;
        taken.suspected = silent || why === zeros;
        if (taken !== first) closeLine(first);
        const heard = line && delivers(line); // meanwhile, the one before
        closeLine(line);
        line = undefined;
        if (!wanted) {
          closeLine(taken);
          return false;
        }
        line = taken;
        for (const one of heard ? [] : taken.early) on.heard(...one);
        taken.early = [];
        system = await usual();
        if (next) on.opened(next.name, why, next !== first);
        return !!next;
      } catch (e) {
        closeLine(first);
        throw e;
      } finally {
        opening = undefined;
      }
    })());
  }

  function packet(l: Line, samples: Int16Array, rms: number) {
    const now = performance.now();
    l.firstAt ||= now;
    l.packetAt = now;
    if (rms > 0) {
      if (l.suspected && now - (l.soundAt || l.openedAt) > 2000)
        quietByNature.add(l.id);
      l.soundAt = now;
      l.suspected = false;
      if (!l.mutedAt) tries = 0;
    }
    if (l === line) on.heard(samples, rms, now);
    else l.early.push([samples, rms, now]);
  }

  // Opens it anew, at first at once and then less and less often.
  function repair(why: string) {
    if (!wanted || opening || timer) return;
    if (tries >= tryAfter.length) return;
    if (!tries) on.gap();
    timer = window.setTimeout(async () => {
      timer = 0;
      try {
        await open(why);
      } catch (e) {
        const what = trouble(e);
        if (what !== "nothing") {
          closeLine(line);
          line = undefined;
          tries = tryAfter.length; // more tries bring no other answer
          return on.failed(what, why);
        }
      }
      if (tries === tryAfter.length && !(line && delivers(line)))
        on.failed("nothing", why);
    }, tryAfter[tries++]);
  }
  const trouble = (e: unknown): Trouble => {
    const name = e instanceof Error && e.name;
    if (name === "NotFoundError") return "gone";
    return name === "NotAllowedError" ? "blocked" : "nothing";
  };

  // Four signs that it has gone, each seen by itself, because not every computer
  // gives every one: its track ends; its track falls mute; no sound comes at
  // all; and what comes is nothing but zeros.
  setInterval(async () => {
    if (!wanted || !line || opening) return;
    const c = await on.audio();
    if (!line || c.state !== "running") return; // nothing can come yet
    const now = performance.now(),
      l = line;
    if (l.track.readyState === "ended") return repair("it ended");
    if (l.mutedAt && now - l.mutedAt > muted) return repair("muted");
    if (now - (l.packetAt || l.openedAt) > noPackets)
      return repair("no sound came");
    if (
      now - (l.soundAt || l.openedAt) > onlyZeros &&
      !l.suspected &&
      !quietByNature.has(l.id)
    )
      repair(zeros);
  }, look);

  let settling = 0;
  navigator.mediaDevices?.addEventListener("devicechange", () => {
    clearTimeout(settling); // several come for one plug
    settling = window.setTimeout(async () => {
      if (!wanted) return;
      if (line && system === (await usual())) return;
      await afresh("another device");
    }, 300);
  });

  // Begins again, whatever was tried before.
  async function afresh(why: string, zerosToo = true) {
    wanted = true;
    tries = 0;
    clearTimeout(timer);
    timer = 0;
    if (opening) await opening.catch(() => {});
    try {
      return await open(why, zerosToo);
    } catch (e) {
      if (line && delivers(line)) return true; // the old one still works
      closeLine(line);
      line = undefined;
      on.failed(trouble(e), why);
      return false;
    }
  }

  return {
    async open() {
      wanted = true;
      if (!line) await open("the player's press");
    },
    again: () => afresh("nothing was heard", false),
    close() {
      wanted = false;
      clearTimeout(timer);
      timer = 0;
      closeLine(line);
      line = undefined;
    },
    choose(name) {
      if (name === choice) return;
      choice = name;
      if (wanted) void afresh("the player's choice");
    },
    isOpen: () => !!line,
    hears: () => !!line && delivers(line),
  };
}
