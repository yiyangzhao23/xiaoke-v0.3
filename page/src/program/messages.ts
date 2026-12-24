// What the program and this page say to each other. Do not change this file: it is
// written from internal/wire, where each message is explained. After a change there:
//
//   go test ./internal/wire -update

export type State = {
  type: "state";
  state: Doing;
};

export type Transcript = {
  type: "transcript";
  turn: number;
  text: string;
  whole: boolean;
};

export type Clause = {
  type: "clause";
  turn: number;
  clause: number;
  text: string;
};

export type Play = {
  type: "play";
  turn: number;
  clause: number;
  samples: number;
};

export type Length = {
  type: "length";
  turn: number;
  clause: number;
  samples: number;
};

export type Mute = {
  type: "mute";
  turn: number;
  kind: Failure;
  model?: string;
};

export type Aside = {
  type: "aside";
  turn: number;
};

export type Again = {
  type: "again";
  turn: number;
  text: string;
};

export type Body = {
  type: "body";
  turn: number;
  clause: number;
  line: string;
  more?: boolean;
};

export type Wordless = {
  type: "wordless";
  turn: number;
};

export type Hint = {
  type: "hint";
  turn: number;
};

export type Error = {
  type: "error";
  turn: number;
  kind: Failure;
  op: string;
  model?: string;
};

export type Done = {
  type: "done";
  turn: number;
  history: string;
  cut: boolean;
  reason: string;
};

export type Speech = {
  type: "speech";
  on: boolean;
  unable?: boolean;
};

export type Look = {
  type: "look";
  id: number;
  of: Source;
  small: boolean;
  part?: number[];
};

export type Sight = {
  type: "sight";
  black: boolean;
};

export type Urge = {
  type: "urge";
  line: boolean;
};

export type Near = { type: "near" };

export type Capped = { type: "capped" };

export type Refused = {
  type: "refused";
  model: string;
};

export type Act = {
  type: "act";
  state: Acting;
  step?: number;
  say?: string;
  id?: number;
  task?: string;
  how?: string;
  texts?: string[];
  click?: boolean;
  x: number;
  y: number;
  picture?: string;
};

export type Held = {
  type: "held";
  on: boolean;
};

export type Waits = {
  type: "waits";
  waits: Wait[];
};

export type Browse = {
  type: "browse";
  id?: number;
  url?: string;
};

export type Mirror = {
  type: "mirror";
  id: number;
  line: string;
};

export type Practise = {
  type: "practise";
  id: number;
  line?: unknown;
  program?: string;
};

export type Tries = {
  type: "tries";
  line: unknown;
};

export type Book = {
  type: "book";
  moves: Record<string, unknown>;
};

export type Panel = {
  type: "panel";
  last: number;
  events: Event[];
  books: Spent;
};

export type Recording = {
  type: "recording";
  where: string;
};

/** What the program tells the page. */
export type ToPage =
  | State
  | Transcript
  | Clause
  | Play
  | Length
  | Mute
  | Aside
  | Again
  | Body
  | Wordless
  | Hint
  | Error
  | Done
  | Speech
  | Look
  | Sight
  | Urge
  | Near
  | Capped
  | Refused
  | Act
  | Held
  | Waits
  | Browse
  | Mirror
  | Practise
  | Tries
  | Book
  | Panel
  | Recording;

export type ActNo = { type: "act-no" };

export type ActPermit = { type: "act-permit" };

export type ActStop = { type: "act-stop" };

export type ActYes = {
  type: "act-yes";
  id: number;
};

export type Audible = {
  type: "audible";
  turn: number;
};

export type Began = {
  type: "began";
  turn: number;
  clause: number;
  line: string;
};

export type Camera = {
  type: "camera";
  open: boolean;
  new: boolean;
};

export type Cursor = {
  type: "cursor";
  turn: number;
  clause: number;
  samples: number;
};

export type Debug = {
  type: "debug";
  open: boolean;
  after: number;
};

export type Endpoint = {
  type: "endpoint";
  turn: number;
};

export type Figure = {
  type: "figure";
  text: string;
};

export type Forget = {
  type: "forget";
  name: string;
};

export type Key = { type: "key" };

export type Level = {
  type: "level";
  level: string;
};

export type Listen = {
  type: "listen";
  rate: number;
};

export type Looked = {
  type: "looked";
  id: number;
};

export type Mark = {
  type: "mark";
  turn: number;
  text: string;
};

export type Microphone = {
  type: "microphone";
  name?: string;
  why: string;
};

export type Mirrored = {
  type: "mirrored";
  id: number;
  jpeg?: string;
  cannot?: string;
};

export type Pose = {
  type: "pose";
  now?: string;
  cannot?: string;
  noticed?: string;
};

export type Practised = {
  type: "practised";
  id: number;
  came: Tried;
};

export type Remark = {
  type: "remark";
  turn: number;
};

export type Room = {
  type: "room";
  text: string;
};

export type Say = {
  type: "say";
  name: string;
};

export type Silent = {
  type: "silent";
  turn: number;
};

export type Stop = {
  type: "stop";
  turn: number;
};

export type Talk = {
  type: "talk";
  turn: number;
  rate: number;
  more?: boolean;
};

export type Text = {
  type: "text";
  turn: number;
  text: string;
};

export type WaitOff = {
  type: "wait-off";
  id: number;
};

export type Watch = {
  type: "watch";
  open: boolean;
  label: string;
};

/** What the page tells the program. */
export type FromPage =
  | ActNo
  | ActPermit
  | ActStop
  | ActYes
  | Audible
  | Began
  | Camera
  | Cursor
  | Debug
  | Endpoint
  | Figure
  | Forget
  | Key
  | Level
  | Listen
  | Looked
  | Mark
  | Microphone
  | Mirrored
  | Pose
  | Practised
  | Remark
  | Room
  | Say
  | Silent
  | Stop
  | Talk
  | Text
  | WaitOff
  | Watch;

export type Doing = "idle" | "listening" | "thinking" | "speaking";

export type Failure =
  | "noKey"
  | "auth"
  | "money"
  | "model"
  | "rateLimit"
  | "server"
  | "request"
  | "timeout"
  | "network"
  | "response"
  | "budget"
  | "canceled"
  | "earWait"
  | "earNone"
  | "error";

export type Source = "window" | "camera";

export type Acting =
  | "permit"
  | "confirm"
  | "soon"
  | "wait"
  | "step"
  | "blocked"
  | "off";

export type Wait = {
  id: number;
  for: string;
  until: string;
};

export type Event = {
  n: number;
  at: number;
  request?: Request;
  step?: Step;
  log?: LogEntry;
};

export type Spent = {
  hour: number;
  today: number;
  unsure: boolean;
};

export type Tried = {
  line?: unknown;
  seconds?: number;
  text?: string;
  failed?: string;
};

export type Settings = {
  state: KeyState;
  store: string;
  signIn: SignIn;
  busy: boolean;
  prefs: Prefs;
  models: Models;
  spent: Spent;
};

export type Files = {
  state: Fetching;
  done: number;
  total: number;
  ear: boolean;
  earUnable?: boolean;
  avatar: boolean;
  problem?: Trouble;
};

export type KeyLeft = { left: number | null };

export type NewKey = { key: string };

export type KeyKept = { store: string };

export type SignInAt = { url: string };

export type NewSlot = {
  own: boolean;
  address: string;
  model: string;
  speaker?: string;
  key: string;
};

export type SlotsTaken = { forgets: boolean };

export type NotTaken = {
  role: string;
  why: SlotProblem;
};

export type Problem = { error: string };

export type Request = {
  request: number;
  place: string;
  model: string;
  began: number;
  took: number;
  in: number;
  cached: number;
  out: number;
  cost: number;
  basis: Basis;
  failed: string;
};

export type Step = {
  step: string;
  thought: number;
  who: string;
  model: string;
  took: number;
  why?: string;
  about?: string;
  p?: number;
  yes?: boolean;
  request?: number;
  host?: string;
  failed?: string;
};

export type LogEntry = { text: string };

export type KeyState = "present" | "absent" | "unknown";

export type SignIn =
  | ""
  | "waiting"
  | "in"
  | "declined"
  | "stale"
  | "unreachable"
  | "unsaved";

export type Prefs = {
  level: Chatty;
  volume: number;
  talk: Talking;
  playTalk: Talking;
  typing: boolean;
  hourCap: number;
  met: boolean;
  avatar: string;
  microphone: string;
  place: PlaceFor;
  toldLearns: boolean;
};

export type Models = {
  voices: Voice[];
  voice: string;
  slots: Record<string, Slot>;
  wrong: string;
  learns: boolean;
};

export type Fetching = "" | "working" | "done" | "failed";

export type Trouble = "network" | "damaged" | "full" | "disk";

export type SlotProblem =
  | "address"
  | "unsaved"
  | "noKey"
  | "auth"
  | "money"
  | "model"
  | "rateLimit"
  | "server"
  | "request"
  | "timeout"
  | "network"
  | "response"
  | "budget"
  | "canceled"
  | "earWait"
  | "earNone"
  | "error";

export type Basis = "told" | "counted" | "most";

export type Chatty = "quiet" | "normal" | "chatty";

export type Talking = "" | "hold" | "auto" | "type";

export type PlaceFor = "stage" | "room";

export type Voice = {
  name: string;
  label: string;
};

export type Slot = {
  own: boolean;
  address: string;
  model: string;
  speaker?: string;
};
