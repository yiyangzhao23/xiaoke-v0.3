// Large pictures on her clothes cost the graphics card memory the game needs. So
// they are made smaller once she is loaded.
import { Mesh, Texture, type Object3D, type Source } from "three";

// No texture is wider or higher than this; she is never drawn larger.
const widest = 1024;

/** Every texture on her, each once. */
function texturesOf(scene: Object3D): Set<Texture> {
  const textures = new Set<Texture>();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    for (const m of [node.material].flat()) {
      const uniforms = Object.values(m.uniforms ?? {}) as { value: unknown }[];
      for (const v of [...Object.values(m), ...uniforms.map((u) => u?.value)])
        if (v instanceof Texture) textures.add(v);
    }
  });
  return textures;
}

/** Makes the large pictures on her smaller. */
export async function shrink(scene: Object3D): Promise<void> {
  const seen = new Set<Source>();
  for (const t of texturesOf(scene)) {
    const image = t.image as ImageBitmap | undefined;
    const size = image && Math.max(image.width, image.height);
    if (seen.has(t.source)) {
      t.needsUpdate = true;
      continue;
    }
    if (!size || size <= widest) continue;
    seen.add(t.source);
    const k = widest / size;
    t.image = await createImageBitmap(image, {
      resizeWidth: Math.max(1, Math.round(image.width * k)),
      resizeHeight: Math.max(1, Math.round(image.height * k)),
      resizeQuality: "high",
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    });
    image.close?.();
    t.needsUpdate = true;
  }
}
