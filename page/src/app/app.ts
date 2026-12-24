// The app: the View that is shown, and the parts that change it. Each part has
// one concern and its own file; it is made with this object and reaches the
// others through it, by name. Nothing is done here but joining them.
import type { FromPage } from "../program/index.ts";
import { type UI, type View, createUI } from "../screens/index.ts";
import { createTalk } from "../talk/index.ts";
import { firstView } from "./first-view.ts";
import {
  type Camera,
  type Game,
  type Hands,
  createCamera,
  createGame,
  createHands,
} from "./game/index.ts";
import { happenings } from "./happenings.ts";
import {
  type Arrival,
  type Her,
  type Learning,
  createArrival,
  createHer,
  createLearning,
} from "./her/index.ts";
import {
  type Key,
  type Services,
  type Settings,
  createKey,
  createServices,
  createSettings,
} from "./player/index.ts";
import { type Pressing, createPressing } from "./press.ts";
import {
  type Microphone,
  type Offers,
  type Voice,
  type Words,
  createMicrophone,
  createOffers,
  createVoice,
  createWords,
} from "./talking/index.ts";
import { type Local, createLocal } from "./talking/local.ts";
import {
  type Connection,
  type Guides,
  type Notices,
  createConnection,
  createGuides,
  createNotices,
} from "./troubles/index.ts";

/** Talking with the program: her voice, the microphone and the messages. */
export type Talk = Omit<ReturnType<typeof createTalk>, "send"> & {
  send(message: FromPage): void;
};

/** Everything there is of the page at work. There is one. */
export class App {
  /** What is shown now. Only `change` changes it. */
  view: View = firstView;
  readonly root: HTMLElement;
  readonly ui: UI;

  // The player: what they chose, their key, services of their own.
  readonly settings: Settings = createSettings(this);
  readonly key: Key = createKey(this);
  readonly services: Services = createServices(this);
  // She: her body and place, what she learns, how she arrives.
  readonly her: Her = createHer(this);
  readonly learning: Learning = createLearning(this);
  readonly arrival: Arrival = createArrival(this);
  // The talk between them.
  readonly words: Words = createWords(this);
  readonly offers: Offers = createOffers(this);
  readonly voice: Voice = createVoice(this);
  readonly microphone: Microphone = createMicrophone(this);
  readonly local: Local = createLocal(this);
  // What she sees, and what she does with the mouse.
  readonly game: Game = createGame(this);
  readonly camera: Camera = createCamera(this);
  readonly hands: Hands = createHands(this);
  // What goes wrong.
  readonly notices: Notices = createNotices(this);
  readonly guides: Guides = createGuides(this);
  readonly connection: Connection = createConnection(this);

  readonly talk: Talk = createTalk(happenings(this), () => this.her.body());
  /** What each button does. After all the parts, whose entries it joins. */
  readonly pressing: Pressing = createPressing(this);

  constructor(root: HTMLElement) {
    this.root = root;
    this.ui = createUI(root, this.view, {
      press: this.pressing.byName,
      frame: this.her.stand,
      covered: this.her.words,
      lit: this.her.light,
    });
  }

  /** Changes this much of what is shown, and draws it. */
  change(part: Partial<View>): void {
    this.view = { ...this.view, ...part };
    this.ui.show(this.view);
    this.her.follow(this.view);
    this.microphone.follow();
  }
}
