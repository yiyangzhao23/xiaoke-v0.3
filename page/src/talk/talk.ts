// Talking with the program on this computer. Here its parts are put together, and
// here is all that the page can do with a talk. It decides nothing about the page;
// it tells what happens through TalkEvents.
import type { Body, News } from "../avatar/index.ts";
import type { FromPage, Panel } from "../program/index.ts";
import { createOutput, type FromOutput } from "../sound/index.ts";
import { createAsked } from "./asked.ts";
import {
  createSaved,
  createSeen,
  type Saved,
  type Seen,
} from "./checks/index.ts";
import type { TalkEvents } from "./events.ts";
import { createHandlers } from "./handlers.ts";
import { createPlayer } from "./player.ts";
import type { Shared } from "./shared.ts";
import { createSocket, smallPicture } from "./socket.ts";
import { createStanding } from "./standing.ts";
import { createTurns, watchSound } from "./turn/index.ts";

export type Talk = Saved & {
  /** For the checks and the developer's panel. */
  readonly seen: Seen;

  // ---- the program -----------------------------------------------------------
  /** Opens the connection. take: also if another page has her. */
  connect(take?: boolean): void;
  /** Ends the connection for good, as when she is told to go. */
  close(): void;
  /** Says something to the program that nothing else here says. */
  send(m: FromPage): void;
  /** The program's events for the developer's panel. Gives how to stop them. */
  debug(take: (told: Panel) => void): () => void;

  // ---- the microphone --------------------------------------------------------
  /** Opens it, if it is not. Rejects like getUserMedia. */
  microphone(): Promise<void>;
  /** The player's own, by name; "" is the system's. */
  chooseMic(name: string): void;
  closeMic(): void;
  hasMic(): boolean;
  /** Whether sound comes from it at this moment. */
  hears(): boolean;
  /** Opens it anew because nothing was heard, and says whether anything is now. */
  hearAgain(): Promise<boolean>;

  // ---- speaking and writing to her -------------------------------------------
  /** She listens by herself, or no longer. */
  listen(yes: boolean): void;
  /** The button is pressed: what is said from here on is kept. */
  pressed(): void;
  /** The turn of that press begins. */
  startTalk(): void;
  /** Nothing comes of the press. */
  forget(): void;
  /** The button is let go. */
  letGo(): void;
  sendText(text: string): void;
  /**
   * The player's word on a turn; without a number, on the last one. Gives the
   * number.
   */
  mark(text?: string, n?: number): number | undefined;

  // ---- hearing her -----------------------------------------------------------
  /** The sound of the page. The player must have pressed something. */
  audio(): Promise<AudioContext>;
  /** From 0 to 1. */
  volume(v: number): void;
  /** Stops her in the middle of a word. */
  hush(): void;
  /** One of her fixed lines, by its name. */
  say(name: string): void;
  /** How much she talks by herself. */
  level(v: string): void;

  // ---- what she knows --------------------------------------------------------
  /** What her body says about itself, for her mind. */
  told(news: News): void;
  /** The label of the window she looks at, or none. */
  watch(label: string | undefined): void;
  /** The player's camera is on, or no longer. */
  camera(on: boolean): void;
  /** One of the small pictures of that window. */
  small(jpeg: Uint8Array): void;
};

/** A talk that is not connected yet. body gives her, once she is there. */
export function createTalk(on: TalkEvents, body: () => Body | undefined): Talk {
  const seen = createSeen();
  const socket = createSocket({
    opened,
    closed,
    message: (m) => handle(m),
    sound: (bytes) => turns.take(bytes),
  });
  const { send, binary } = socket;
  const output = createOutput(played);
  const shared: Shared = { on, send, body, output, seen };
  const packet = (n: number, { buffer, byteOffset, byteLength }: Int16Array) =>
    binary(n, new Uint8Array(buffer, byteOffset, byteLength));

  const turns = createTurns(shared);
  const player = createPlayer(shared, turns, packet);
  const asked = createAsked(shared, binary, turns, player.speaks);
  const standing = createStanding(send);
  const handle = createHandlers(shared, { turns, player, asked, standing });
  watchSound(shared, turns);

  function opened() {
    seen.connected = true;
    turns.recount();
    player.drop();
    standing.again();
    player.ears.connected();
    on.open(true, false);
  }
  function closed(taken: boolean, meant: boolean) {
    seen.connected = false;
    turns.drop();
    player.drop();
    turns.quiet();
    if (!meant) on.open(false, taken);
  }
  // What is heard of her at this moment.
  function played(m: FromOutput) {
    const ms = () => performance.now() - player.ears.lastLoud();
    switch (m.type) {
      case "cursor":
        return turns.heard(m);
      case "aside":
        return void seen.looks.push({ turn: m.turn, ms: ms() });
      case "audible":
        send({ type: "audible", turn: m.turn });
        seen.waits.push({ turn: m.turn, ms: ms() });
    }
  }

  const { mic, ears } = player;
  return {
    ...createSaved(shared, turns, packet),
    ...{ seen, send },
    connect: socket.connect,
    close() {
      turns.quiet();
      player.closeMic();
      socket.close();
    },
    debug: standing.debug,

    microphone: mic.open,
    chooseMic: mic.choose,
    closeMic: player.closeMic,
    hasMic: mic.isOpen,
    hears: mic.hears,
    hearAgain: mic.again,

    listen: ears.listen,
    pressed: ears.pressed,
    startTalk: player.startTalk,
    forget: ears.forget,
    letGo: ears.letGo,
    sendText: player.text,
    mark(text = "", n = turns.now()?.n) {
      if (n) send({ type: "mark", turn: n, text });
      return n;
    },

    audio: output.audio,
    volume: output.volume,
    hush: turns.hush,
    say: (name) => send({ type: "say", name }),
    level: standing.level,

    told: standing.told,
    watch: standing.watch,
    camera: standing.camera,
    small(jpeg) {
      if (standing.watching()) binary(smallPicture, jpeg);
    },
  };
}
