// Turns the eyes of the model. Her lids belong to the face (face.ts).
import { VRMLookAtBoneApplier, type VRM } from "@pixiv/three-vrm";
import type { Frame } from "../../motion/index.ts";

/** From here on the model looks where a frame says, and at nothing by itself. */
export function createEyes(vrm: VRM): (gaze: Frame["gaze"]) => void {
  const { lookAt } = vrm;
  if (!lookAt) return () => {};
  lookAt.target = null;
  const reaches = reachesOf(lookAt.applier);
  return ({ turn, up, past }) => {
    // The model's own limits say how far its eyes turn; a person's eyes
    // reach about 28 degrees, and that is given all of it.
    lookAt.yaw = Math.max(-1, Math.min(1, turn / 28)) * 90;
    lookAt.pitch = Math.max(-1, Math.min(1, up / 24)) * 90;
    for (const { map, own, further } of reaches)
      map.outputScale = own + Math.abs(further(past));
  };
}

// How far the eyes go each way in the model, and what of a look that is meant to
// go further belongs to that way.
type Past = Frame["gaze"]["past"];
function reachesOf(applier: unknown) {
  if (!(applier instanceof VRMLookAtBoneApplier)) return [];
  const aside = ({ turn }: Past) => turn;
  return [
    { map: applier.rangeMapHorizontalInner, further: aside },
    { map: applier.rangeMapHorizontalOuter, further: aside },
    {
      map: applier.rangeMapVerticalDown,
      further: ({ up }: Past) => Math.min(0, up),
    },
    {
      map: applier.rangeMapVerticalUp,
      further: ({ up }: Past) => Math.max(0, up),
    },
  ].map((way) => ({ ...way, own: way.map.outputScale }));
}
