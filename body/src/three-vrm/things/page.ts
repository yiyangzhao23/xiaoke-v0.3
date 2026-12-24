// A page to draw on: a sheet with the drawing on it, as far as that is there. The
// drawing itself is put down in ink.ts, in the same picture in which her pen is,
// and only when somebody sees it: while she draws, the player mostly sees the back.
import {
  CanvasTexture,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import { drawingOf, type Held, type Drawing } from "../../items/index.ts";
import type { Own } from "../../room/index.ts";
import { drawInk } from "./ink.ts";

// Dots to a metre: a line of a millimetre is sharp when the page fills a
// window.
const fine = 3800;

export type Page = {
  mesh: Mesh;
  /** What is on it from now on, or nothing. */
  show(page: Held["page"]): void;
  dispose(): void;
};

/** An empty one; at and turn are its place on the thing that it is a part of. */
export function createPage({ at, turn, size }: NonNullable<Own["page"]>): Page {
  const [wide, high] = size;
  const pen = penFor(wide, high);
  const texture = new CanvasTexture(pen.canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
  const mesh = new Mesh(new PlaneGeometry(wide, high), material);
  mesh.position.set(...at);
  mesh.quaternion.set(...turn);

  let wanted: Held["page"];
  let svg: string | undefined;
  let drawing: Drawing;
  let there = -1; // how much of it is on the page
  const eye = new Vector3();
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    mesh.worldToLocal(eye);
    if (eye.z > 0) bring(); // in front of it
  };

  // What is wanted, on the page.
  function bring() {
    const next = wanted?.svg ?? "";
    if (next !== svg) {
      // One that goes on has nothing new on it until the pen gets there.
      if (svg === undefined || !next.startsWith(svg)) there = -1;
      svg = next;
      drawing = drawingOf(svg, size);
    }
    const much = Math.min(wanted?.long ?? 0, drawing.long);
    if (much === there) return;
    there = much;
    drawInk(pen, drawing, much, fine);
    texture.needsUpdate = true;
  }

  return {
    mesh,
    show(page: Held["page"]) {
      wanted = page;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}

// Draws on a sheet of that size in metres.
function penFor(wide: number, high: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(wide * fine);
  canvas.height = Math.round(high * fine);
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("nothing can be drawn here");
  return pen;
}
