// The View: everything that is shown, in one object. app changes it, ui.ts
// draws it. Nothing here does anything.
import type { Place } from "../place/index.ts";
import type {
  Chatty,
  Slot,
  SlotName,
  Talking,
  Voice,
  Wait,
} from "../program/index.ts";
import type { BlockId, GuideId, NoticeId } from "../texts/index.ts";

/** What the page of settings shows. */
export type Settings = Readonly<{
  chatty: Chatty;
  voice: string; // the name of one of these, or of the player's own
  voices: readonly Voice[];
  learns: boolean; // new movements are written for her
  modelsWrong?: string; // why the player's file of models is not in use
  volume: number;
  microphone: string; // chosen, by name; "": the computer's
  place: Place; // what is around her
  mic: boolean; // the browser lets us use one
  talk: Talking; // when not playing
  playTalk?: Talking; // while playing; asked once
  hourCap: number;
  spentToday: number;
  spentHour: number;
  left?: number; // what the key may still spend, when it has a limit
  account: string;
  avatar: string;
  slots: Readonly<Record<SlotName, Slot>>;
}>;

/** One thing that was said. */
export type Line = Readonly<{ who: "you" | "her"; text: string }>;

/** What she would do with the mouse, for the player to say yes or no. */
export type Confirm = Readonly<{
  task: string;
  how: string;
  texts: readonly string[]; // everything she would type
  picture: string;
  x?: number; // where she would click, in percent; none for a key
  y?: number;
}>;

/** Everything that is shown. */
export type View = Readonly<{
  screen: "meet" | "login" | "greet" | "home" | "settings" | "blocked";
  block?: BlockId; // blocked: why
  notice?: NoticeId;
  about?: string; // the model that a notice is about
  settings: Settings;

  // Her.
  body: boolean; // her model is loaded and can be drawn
  doing: "rest" | "listen" | "think" | "speak";
  deaf?: boolean; // she would listen by herself, but was told not to
  waits?: readonly Wait[];
  learnt?: readonly string[]; // what she has learnt, by name
  forget?: string; // the one that the player is asked about

  // The first start.
  progress?: number; // meet
  size?: number; // meet: all that is to be downloaded, in MB
  waiting?: boolean; // login: the sign-in page is open
  checking?: boolean; // login: the service is asked about a key
  instead?: boolean; // login: for another key than the one there is
  greeting?: "ask" | "try";

  // What was said.
  heard?: string;
  said?: string;
  offer?: string; // one thing she offers to do next, as a button
  lines: readonly Line[]; // this session, memory only
  recording?: string; // the file in which this talk is kept, if it is

  // held: a window is still shared, but she is not looking at it.
  playing?: "watching" | "paused" | "held";
  // The player's camera is on: what it shows, for the small picture.
  camera?: MediaStream;
  readies?: boolean; // the button is held, and the microphone is being opened
  microphone?: string; // the name of the one in use
  microphones?: readonly string[]; // those there are

  // One question at a time; of several, the first of these is seen.
  guide?: GuideId;
  ask?: "talk" | "quit" | "lines" | "mark" | "money";
  permit?: boolean; // the system will ask whether she may use the mouse
  confirm?: Confirm;

  mode: "cloud" | "local" | "offline";
  local: boolean; // the browser has the local model

  // wait: until the player's hand has left the mouse. soon: she has said she
  // will start. Then the step she is on.
  acting?: "wait" | "soon" | number;
  held?: boolean; // the player speaks, so her hands wait

  advancedOpen?: boolean; // the player fills in services of their own
  advanced?: string; // what came of trying them
}>;
