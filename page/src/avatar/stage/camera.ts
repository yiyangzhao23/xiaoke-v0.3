// Where the camera stands: for a picture that her body asks for, or so that all of
// her, or what lies between two heights, is in it.
import { MathUtils, Vector3, type Box3, type PerspectiveCamera } from "three";
import { eyesOf, type Picture } from "@xiaoke/body";

const radians = MathUtils.degToRad;
/** Half the height that is seen, for each metre of distance. */
const halfOf = (camera: PerspectiveCamera) => Math.tan(radians(camera.fov / 2));

/** As her body wants to be seen, in a window so many pixels high. */
export function aimAs(
  camera: PerspectiveCamera,
  seen: Picture,
  high: number,
  orbit: number, // degrees further round her
): void {
  const far = high / (2 * halfOf(camera) * seen.scale);
  camera.position.set(...eyesOf({ ...seen, yaw: seen.yaw + orbit }, far));
  camera.lookAt(...seen.at);
  camera.updateProjectionMatrix();
}

export type Whole = {
  box: Box3; // all of her, as she was measured
  // Where she stands, once that is known: her hair and ribbons are behind her,
  // so the middle of the box is not the middle of her.
  spot?: { x: number; z: number };
  heights?: readonly [number, number]; // only what lies between, in metres
  orbit: number; // degrees round her
};

/** All of her, from the front or from so far round. */
export function aimAtAll(
  camera: PerspectiveCamera,
  { box, spot, heights, orbit }: Whole,
): void {
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  if (spot) [center.x, center.z] = [spot.x, spot.z];
  const target = heights ? (heights[0] + heights[1]) / 2 : center.y;
  const vertical = heights ? heights[1] - heights[0] : size.y * 1.14;
  const horizontal = (size.x * 1.2) / Math.max(0.3, camera.aspect);
  const distance = Math.max(vertical, horizontal) / (2 * halfOf(camera));
  const yaw = radians(orbit);
  camera.position.set(
    center.x + distance * Math.sin(yaw),
    target,
    center.z + distance * Math.cos(yaw),
  );
  camera.lookAt(center.x, target, center.z);
  camera.updateProjectionMatrix();
}
