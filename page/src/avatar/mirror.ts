// Her mirror: a picture of her that the page never shows. She can look at how
// she stands now, or try a line first and correct it before anybody sees it.
import { pause, type LiveBody } from "@xiaoke/body/three-vrm";
import type { Stage } from "./stage/index.ts";

export type Reflection = {
  jpeg: string; // base64, up to four moments from left to right
  cannot: string[]; // what of the line her body could not do
};
const seen = { width: 560, height: 520 };

/** Draws her as she stands, or some moments of a line, beside each other. */
export async function reflection(
  stage: Stage,
  body: LiveBody,
  line?: string,
): Promise<Reflection> {
  const { width, height } = seen;
  const { poses, resume, done, cannot } = await body.rehearse(line);
  const strip = document.createElement("canvas");
  strip.width = width * poses.length;
  strip.height = height;
  const g = strip.getContext("2d")!;
  g.fillStyle = "#4a4570"; // light gloves and dark ribbons both show on it
  g.fillRect(0, 0, strip.width, height);
  try {
    for (const [i, pose] of poses.entries()) {
      stage.picture(pose, resume, g, [i * width, 0, width, height]);
      await pause();
    }
  } finally {
    done();
  }
  const blob = await new Promise<Blob>((ok, no) =>
    strip.toBlob(
      (b) => (b ? ok(b) : no(new Error("no picture"))),
      "image/jpeg",
      0.8,
    ),
  );
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { jpeg: btoa(text), cannot };
}
