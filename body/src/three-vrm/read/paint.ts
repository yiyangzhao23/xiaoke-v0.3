// The colours on a mesh: of its material, and of the picture on that.
import type { Material, Mesh, Texture } from "three";
import { colourName } from "../../wears/index.ts";
import type { Values } from "../human.ts";

type Pixels = { data: ArrayLike<number>; width: number; height: number };
type Painted = Material & {
  map?: Texture | null;
  color?: { r: number; g: number; b: number };
};
/** The name of the colour in the middle of a face, by its corners, or "". */
export type ColourAt = (a: number, b: number, c: number) => string;

// Enough to tell the colours of a thing, and quick to read back.
const widest = 256;

/** The first material of a mesh: it says what the mesh is. */
export const materialOf = ({ material }: Mesh): Painted =>
  Array.isArray(material) ? material[0] : material;

/** Reads each picture once, however many meshes have it on them. */
export function createPaint(): (mesh: Mesh) => ColourAt {
  const pictures = new Map<Texture, Pixels | undefined>();
  const pictureOn = (texture: Texture) => {
    if (!pictures.has(texture)) pictures.set(texture, pixelsOf(texture));
    return pictures.get(texture);
  };
  return (mesh) => {
    const { map, color } = materialOf(mesh);
    const tint = color ?? { r: 1, g: 1, b: 1 };
    // As on a screen.
    const [r, g, b] = [tint.r, tint.g, tint.b].map((x) =>
      x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055,
    );
    if (!map) {
      const plain = colourName(r, g, b);
      return () => plain;
    }
    const picture = pictureOn(map);
    const uv: Values | undefined = mesh.geometry.getAttribute("uv");
    if (!picture || !uv) return () => "";
    const { data, width, height } = picture;
    return (i, j, k) => {
      const x = wrap((uv.getX(i) + uv.getX(j) + uv.getX(k)) / 3);
      let y = wrap((uv.getY(i) + uv.getY(j) + uv.getY(k)) / 3);
      if (map.flipY) y = 1 - y;
      const p =
        4 *
        (Math.min(height - 1, Math.floor(y * height)) * width +
          Math.min(width - 1, Math.floor(x * width)));
      if (data[p + 3] < 128) return ""; // cut out, or thin as a veil
      return colourName(
        (data[p] / 255) * r,
        (data[p + 1] / 255) * g,
        (data[p + 2] / 255) * b,
      );
    };
  };
}
const wrap = (x: number) => x - Math.floor(x);

// The picture on a texture, or nothing if it cannot be read here.
function pixelsOf(texture: Texture): Pixels | undefined {
  const image = texture.image as
    | (CanvasImageSource & Pixels)
    | null
    | undefined;
  if (!image?.width) return;
  if (image.data) return image;
  if (typeof OffscreenCanvas === "undefined") return;
  const k = Math.min(1, widest / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * k));
  const height = Math.max(1, Math.round(image.height * k));
  const pen = new OffscreenCanvas(width, height).getContext("2d", {
    willReadFrequently: true,
  });
  if (!pen) return;
  pen.drawImage(image, 0, 0, width, height);
  return pen.getImageData(0, 0, width, height);
}
