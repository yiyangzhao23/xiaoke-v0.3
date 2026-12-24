// Shows her face: the shapes of a word, her lids, and her mouth when she speaks.
import type { VRM } from "@pixiv/three-vrm";
import type { Frame } from "../../motion/index.ts";

/** From here on the face of the model shows what a frame says, and nothing else. */
export function createFace(vrm: VRM): (frame: Frame) => void {
  const face = vrm.expressionManager;
  if (!face) return () => {};
  const known = new Set(Object.keys(face.expressionMap));
  // Files differ in capital letters.
  const spelt = new Map([...known].map((n) => [n.toLowerCase(), n]));
  const detailed = known.has("MouthSmileLeft");
  const used = new Set<string>();
  for (const name of known) face.setValue(name, 0);

  return (frame) => {
    const talking = frame.mouth > 0.004;
    const weights: Record<string, number> = {
      blinkLeft: frame.lids[0],
      blinkRight: frame.lids[1],
    };
    const shapes = detailed ? frame.shapes : frame.presets;
    for (const [said, v] of Object.entries(shapes)) {
      const name = spelt.get(said.toLowerCase()) ?? said;
      // Speech has the mouth; a smile stays as a trace.
      const quieter =
        talking && /^(Mouth|Jaw|happy|relaxed|sad|angry)/.test(name);
      weights[name] = v * (quieter ? 0.4 : 1);
    }
    if (talking) {
      weights.aa = Math.min(0.85, frame.mouth * 9);
      weights.ih = Math.min(0.25, frame.mouth * 2);
    }
    for (const name of used) if (!(name in weights)) face.setValue(name, 0);
    used.clear();
    for (const [name, v] of Object.entries(weights))
      if (known.has(name)) {
        face.setValue(name, Math.max(0, Math.min(1, v)));
        used.add(name);
      }
  };
}
