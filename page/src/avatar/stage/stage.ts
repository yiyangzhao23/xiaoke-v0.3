// The picture of her: the renderer, the light and the window she is seen in. Her
// file is read in model.ts, and where the camera stands is in camera.ts. It does
// not know how she moves: a body poses her in onBody, and nothing is drawn unless
// somebody calls draw.
import {
  Box3,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  Plane,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { VRMUtils, type VRM } from "@pixiv/three-vrm";
import type { Picture, Ray } from "@xiaoke/body";
import { aimAs, aimAtAll } from "./camera.ts";
import { readModel, settle } from "./model.ts";

// Where the light comes from, for whoever looks from the first view. It goes
// round her with the view, so that she is never dark.
const daylight = [1, 2, 2] as const;
const up = new Vector3(0, 1, 0);
const ground = new Plane(up, 0.01);
// Of her from the waist up, in metres, for a picture without other heights.
const waistUp = [0.84, 2.12] as const;

/** The window she is seen in, in its own pixels. */
export type Shown = {
  wide: number;
  high: number;
  top: number; // covered by controls at the top
  foot: number; // and at the foot
  words: number; // and by her words, above that
  broad: number; // how broad she is, in metres
};
type Rect = readonly [x: number, y: number, width: number, height: number];

export type Stage = {
  readonly camera: PerspectiveCamera;
  /** She, once her file is there. */
  readonly model: VRM | undefined;
  readonly window: Shown;
  /** Poses her, before her hair and skirt follow. */
  onBody?: (now: number, camera: PerspectiveCamera) => void;
  /** False if another file was asked for meanwhile. Throws, in words for the player. */
  load(data: Promise<ArrayBuffer>): Promise<boolean>;
  /** Where she stands, x and z in metres, and how she wants to be seen. */
  stand(x: number, z: number, seen?: Picture): void;
  /** So high do her words reach, in pixels from the lower edge. */
  words(high: number): void;
  /** What is around her, or nothing. */
  surround(object?: Object3D): void;
  /** The line of sight through a point of the page. */
  ray(x: number, y: number): Ray;
  /** Moves everything on to that time, in milliseconds. */
  update(now: number): void;
  /** The same, and draws it. */
  draw(now?: number): void;
  /** Draws her alone in a pose into g, and puts everything back. */
  picture(
    pose: () => readonly number[] | void,
    resume: () => void,
    g: CanvasRenderingContext2D,
    rect: Rect,
  ): void;
  /** For the figure's own tool: what lies between two heights, from so far round. */
  inspect(heights: readonly [number, number], orbit: number): void;
};

/** Puts an empty picture into that element. load brings her. */
export function createStage(element: HTMLElement): Stage {
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.05, 50);
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  const key = new DirectionalLight(0xffffff, 1.6);
  const around = new Group(); // the place, which her mirror leaves out
  let vrm: VRM | undefined;
  let loads = 0;
  let previous = performance.now();

  // ---- how she is seen -------------------------------------------------------
  let box: Box3 | undefined; // all of her, as she was measured
  let headAt = 0; // how high her head is when she stands
  let place: { x: number; z: number; seen?: Picture } | undefined;
  let heights: readonly [number, number] | undefined;
  let orbit = 0; // degrees further round her
  function frame() {
    if (!box || box.isEmpty()) return;
    const seen = place?.seen;
    key.position
      .set(...daylight)
      .applyAxisAngle(up, MathUtils.degToRad((seen?.yaw ?? 0) + orbit));
    if (seen && !heights) aimAs(camera, seen, size.high, orbit);
    else aimAtAll(camera, { box, spot: place, heights, orbit });
  }
  const headHeight = () =>
    vrm?.humanoid.getNormalizedBoneNode("head")?.getWorldPosition(new Vector3())
      .y ?? 0;

  // ---- the window ------------------------------------------------------------
  const size = { wide: 1, high: 1, top: 0, foot: 0, words: 0 };
  let spoken = 0;
  function resize() {
    const { width, height } = element.getBoundingClientRect();
    [size.wide, size.high] = [Math.max(1, width), Math.max(1, height)];
    // The style sheet says what is free of her picture: the content box.
    const style = getComputedStyle(element);
    const px = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
    size.top = px("padding-top");
    size.foot = px("padding-bottom");
    size.words = px("--words");
    // In a small window she is small, and drawn as finely as it can be.
    const fine = Math.sqrt(3e6 / (size.wide * size.high));
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.max(1.5, fine)));
    renderer.setSize(size.wide, size.high, false);
    camera.aspect = size.wide / size.high;
    frame();
  }

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  element.append(renderer.domElement);
  key.position.set(...daylight);
  scene.add(new HemisphereLight(0xbfd4ff, 0x30204a, 1.1), key, around);
  new ResizeObserver(resize).observe(element);

  // ---- her file --------------------------------------------------------------
  async function load(data: Promise<ArrayBuffer>) {
    const mine = ++loads;
    const bytes = await data;
    if (mine !== loads) return false;
    const next = await readModel(bytes);
    if (mine !== loads) {
      VRMUtils.deepDispose(next.scene);
      return false;
    }
    if (vrm) {
      scene.remove(vrm.scene);
      VRMUtils.deepDispose(vrm.scene);
    }
    vrm = next;
    settle(vrm);
    scene.add(vrm.scene);
    vrm.update(0);
    vrm.scene.updateMatrixWorld(true);
    box = new Box3().setFromObject(vrm.scene, true);
    headAt = headHeight();
    frame();
    return true;
  }

  // ---- drawing ---------------------------------------------------------------
  function update(now: number) {
    const seconds = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;
    if (!vrm) return;
    stage.onBody?.(now, camera);
    vrm.update(seconds);
  }
  // It is drawn in a corner of the page's own canvas, and that is drawn again
  // before anybody can see it.
  function picture(...[pose, resume, g, rect]: Parameters<Stage["picture"]>) {
    const [x, y, width, height] = rect;
    const { domElement: canvas } = renderer;
    const before = { place, heights, orbit, aspect: camera.aspect };
    const k = Math.min(1, canvas.width / width, canvas.height / height);
    const [w, h] = [Math.floor(width * k), Math.floor(height * k)];
    const whole = renderer.getSize(new Vector2());
    try {
      const ratio = renderer.getPixelRatio();
      renderer.setViewport(0, 0, w / ratio, h / ratio);
      camera.aspect = width / height;
      const [x0, z0, yaw] = pose() ?? [0, 0, 0];
      const lower = headHeight() - headAt;
      heights = [waistUp[0] + lower, waistUp[1] + lower];
      orbit = yaw;
      place = { x: x0, z: z0 };
      around.visible = false;
      frame();
      renderer.render(scene, camera);
      g.drawImage(canvas, 0, canvas.height - h, w, h, x, y, width, height);
    } finally {
      renderer.setViewport(0, 0, whole.x, whole.y);
      ({ place, heights, orbit } = before);
      camera.aspect = before.aspect;
      around.visible = true;
      frame();
      resume();
      renderer.render(scene, camera);
    }
  }

  const stage: Stage = {
    camera,
    get model() {
      return vrm;
    },
    get window() {
      const words = Math.max(size.words, spoken - size.foot);
      return { ...size, words, broad: box ? box.max.x - box.min.x : 0 };
    },
    ...{ load, update, picture },
    stand(x, z, seen) {
      place = { x, z, seen };
      frame();
    },
    words: (high) => void (spoken = high),
    // Her ribbons go through the floor when she is low: the floor of a place
    // hides that, and without one it is cut off.
    surround(object) {
      around.clear();
      if (object) around.add(object);
      renderer.clippingPlanes = object ? [] : [ground];
    },
    ray(x, y) {
      const page = renderer.domElement.getBoundingClientRect();
      const from = camera.getWorldPosition(new Vector3());
      const at = new Vector3(
        ((x - page.left) / page.width) * 2 - 1,
        1 - ((y - page.top) / page.height) * 2,
        0.5,
      ).unproject(camera);
      return { from: from.toArray(), way: at.sub(from).normalize().toArray() };
    },
    draw(now = performance.now()) {
      update(now);
      renderer.render(scene, camera);
    },
    inspect(between, round) {
      heights = between;
      orbit = round;
      frame();
    },
  };
  return stage;
}
