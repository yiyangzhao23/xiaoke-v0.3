// Her body on the page: the model, the lines she writes for it, and what is around
// her, put together. How she moves is @xiaoke/body; here is only what needs a page.
// It draws nothing before a model is there. Whatever goes wrong here, she can still
// talk.
import type { VRM } from "@pixiv/three-vrm";
import {
  createLiveBody,
  notesFor,
  readFigure,
  type LiveBody,
} from "@xiaoke/body/three-vrm";
import {
  describeFigure,
  learn,
  type Frame,
  type Learnt,
  type LooseThings,
} from "@xiaoke/body";
import {
  createReach,
  handOn,
  type Hand,
  type Light,
  type RoomFile,
  type Vec,
} from "../place/index.ts";
import { createLoop, type Spent } from "./loop.ts";
import { reflection, type Reflection } from "./mirror.ts";
import { createStance, type Told } from "./news.ts";
import { practise, type Practised } from "./practise/index.ts";
import { shrink } from "./shrink.ts";
import { createStage, type Stage } from "./stage/index.ts";
import { createSurroundings } from "./surroundings.ts";

export type Body = {
  readonly stage: Stage;
  /** From where the player looks at her. */
  readonly view: Hand;
  /** Brings her, in place of whoever is there. False if another file was asked for meanwhile. */
  load(data: Promise<ArrayBuffer>): Promise<boolean>;

  // ---- her lines -------------------------------------------------------------
  /**
   * One line of hers, as she wrote it, at the moment it should begin. lasts: how
   * long the words take that it goes with, in seconds.
   */
  play(line: string, lasts?: number): void;
  /**
   * Takes a drawing that is still being written: its line so far, each time a
   * stroke is closed, and the whole at last, without more. The first of them
   * begins it. Nothing while she is not there.
   */
  grows(): ((line: string, more: boolean) => void) | undefined;
  /**
   * How long the words after a line have to wait for it, in seconds: 0 for what
   * goes along with them. next is a line that follows it with no words between.
   */
  takes(line: string, next?: string): number;
  /** What she has learnt, all of it: from now on a line can call it. */
  learn(all: Learnt): void;
  /** What a line would become, or a program that makes one, without being seen. */
  practise(what: { line?: unknown; program?: string }): Promise<Practised>;
  /** Goes through a line with small movements, as dancers do who only mark it. */
  tries(line: Readonly<Record<string, unknown>>): void;
  /**
   * What she looks like now, or would look like doing a line. Only for herself:
   * the page shows nothing of it.
   */
  picture(line?: string): Promise<Reflection>;

  // ---- how it is with her ----------------------------------------------------
  /** How loud her voice is just now. */
  level(v: number): void;
  /** The player is speaking. */
  listening(on: boolean): void;
  /** How she is, for the light in her room. */
  light(to: Light): void;
  /** How she stands, in words. */
  stance(): string;

  // ---- how she is seen -------------------------------------------------------
  /** How near she stands when nobody has asked for anything else: 0 is seen whole, 1 close. */
  stand(close: number): void;
  /**
   * How high her words reach on the page, in pixels from its lower edge. 0 when
   * there are none. What counts of her is seen above that.
   */
  words(high: number): void;
  /** The place around her. Without a file there is none, and it costs nothing. */
  room(file?: RoomFile): void;
  /** A game is running, so she takes less of the computer. */
  playing(on: boolean): void;
  /** Something covers her, or no longer. */
  cover(on: boolean): void;
  /** What a frame costs, for the developer's panel. */
  spent(): Readonly<Spent>;
  /** For the checks only. */
  readonly test: BodyTest;
};

export type BodyTest = {
  drawn(): number;
  framing(): number;
  stance(): string;
  light(): Light;
  /** Changes each frame before it is shown. */
  make(change?: (frame: Frame) => Frame): void;
  things(): ReturnType<LooseThings["places"]> | undefined;
  turn(round: number, up: number): void;
  flies(id: string, from: Vec, v: Vec): void;
  /** Nothing is drawn by itself. */
  pause(on: boolean): void;
  /** Draws one frame, at that time in milliseconds. */
  frame(settle?: boolean, clock?: number): void;
};

/**
 * An empty place for her in that element; load brings her. log takes what goes
 * wrong, told what her body has to say for her mind.
 */
export function createBody(
  mount: HTMLElement,
  log: (line: string) => void,
  told: Told = () => {},
): Body {
  const stage = createStage(mount);
  const place = createSurroundings();
  const stance = createStance(told, log, place.where);
  const absent = "her body is not there";
  let live: LiveBody | undefined;
  let learnt: Learnt = {}; // what is in her book
  let near = 0; // how near she stands by herself
  let made: ((frame: Frame) => Frame) | undefined; // a test's own frame

  // ---- a frame -------------------------------------------------------------
  let failed = 0;
  // The page's clock, or a test's, in milliseconds.
  stage.onBody = (now, camera) => {
    const { model } = stage;
    if (!live || !model) return;
    try {
      const frame = live.pose(now / 1000, camera, {
        ...stage.window,
        tall: 1.05 * live.figure.crown,
      });
      if (made) live.show(made(frame));
      const { ground, picture } = frame;
      stage.stand(ground[0], ground[1], picture);
      place.step(model, camera, now);
      for (const { what, why } of live.reports())
        if (what === "cannot") told({ cannot: why });
        // Such as the player coming round to see what she is drawing.
        else if (what === "noticed") told({ noticed: why });
      stance.look(now, { model, live, frame, camera });
    } catch (e) {
      // Let go of what she was doing. If that does not help, she stands
      // still from now on.
      log(`her body: ${e}`);
      told({ cannot: "her body stopped in the middle of it" });
      live.stop();
      if (++failed > 3) live = undefined;
    }
  };
  const loop = createLoop(
    () => !!stage.model,
    (now) => {
      stage.draw(now);
      return live?.spent;
    },
  );

  // ---- what the player does with the mouse ---------------------------------
  const view: Hand = {
    turn: (round, up) => live?.turnView(round, up),
    approach: (by) => live?.approach(by),
    reset: () => live?.resetView(),
  };
  handOn(mount, view, createReach(stage.ray, place.loose, place.hers));

  // ---- her and her room ----------------------------------------------------
  function furnish() {
    place.build();
    stage.surround(place.object());
    const file = place.file();
    if (file) live?.enter(file);
    mount.style.background = place.around();
    told({ room: place.words() });
  }
  // Without its map a figure still moves; she only knows less about herself.
  async function figureOf(model: VRM, file: ArrayBuffer) {
    try {
      return readFigure(model, await notesFor(file));
    } catch (e) {
      log(`her figure: ${e}`);
      return undefined;
    }
  }
  async function load(data: Promise<ArrayBuffer>) {
    if (!(await stage.load(data)) || !stage.model) return false;
    // Before her pictures are made smaller: the colours are read from them.
    const figure = await figureOf(stage.model, await data);
    told({ figure: figure ? describeFigure(figure) : "" });
    live?.dispose();
    live = createLiveBody(stage.model, figure);
    stance.afresh();
    failed = 0;
    await shrink(stage.model.scene);
    furnish();
    live.stand(near, true);
    loop.wake();
    return true;
  }

  return {
    ...{ stage, view, load },
    play: (line, lasts) => void live?.play(line, { lasts }),
    grows: () => live?.grows,
    takes: (line, next) => live?.takes(line, next) ?? 0,
    learn(all) {
      learnt = all;
      learn(all);
    },
    async practise(what) {
      if (!live) return { failed: absent };
      const { figure, things } = live;
      return practise({ figure, things, learnt, ...what });
    },
    tries(line) {
      if (!live || live.doing()) return;
      const { feel } = line;
      const small =
        feel && typeof feel === "object"
          ? { ...feel, size: 0.4 }
          : [feel, "small"].filter(Boolean).join(", ");
      live.play({ ...line, feel: small });
    },
    async picture(line) {
      if (!live) throw new Error(absent);
      return reflection(stage, live, line);
    },
    level: (v) => void live?.speak(v),
    listening: (on) => void live?.listen(on),
    light: place.light,
    stance: stance.now,
    stand(close) {
      near = close;
      live?.stand(close);
    },
    words: stage.words,
    room(file) {
      place.change(file);
      if (live) furnish();
    },
    playing: loop.playing,
    cover: loop.cover,
    spent: () => loop.spent,
    test: {
      drawn: loop.drawn,
      framing: () => near,
      stance: stance.now,
      light: place.lit,
      make: (change) => void (made = change),
      things: () => place.loose()?.places(),
      turn: view.turn,
      flies(id, from, v) {
        place.loose()?.hold(id, from, true);
        place.loose()?.drop(id, v);
      },
      pause: loop.pause,
      frame: (_settle, clock) => stage.draw(clock),
    },
  };
}
