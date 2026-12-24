// Her head, eyes and mouth, where they are not at rest.
import { cross, degree, dot, sub, unit, type Vec } from "../../maths/index.ts";
import { faceWord } from "./face.ts";
import { angle, away, her, sides, type Stand, type Ways } from "./stand.ts";

/** What there is to say of them. */
export function describeHead(
  s: Stand,
  { front, left, toPlayer }: Ways,
): string[] {
  const { front: looks, up } = s.head;
  const said: string[] = [];
  const toFace = unit(sub(s.player, s.joint.head));
  const off = angle(front, toPlayer);
  if (off >= 65 && angle(looks, toFace) < 40)
    said.push(off < 115 ? "脸转过来看着对方" : "回头看着对方");
  else {
    const turn = Math.atan2(dot(looks, left), dot(looks, front)) / degree;
    if (Math.abs(turn) > 30)
      said.push(`脸转向${her[turn > 0 ? "left" : "right"]}边`);
  }
  const pitch = Math.asin(looks[1]) / degree;
  if (pitch < -20) said.push("低着头");
  else if (pitch > 20) said.push("仰着头");
  const roll = Math.asin(cross(up, looks)[1]) / degree;
  if (Math.abs(roll) > 11)
    said.push(`头往${her[roll < 0 ? "left" : "right"]}歪`);

  const [l, r] = s.lids.map((lid) => lid > 0.85);
  if (l && r) said.push("闭着眼");
  else {
    if (l || r) said.push(`${her[l ? "left" : "right"]}眼闭着`);
    const eyes = eyesOn(s, toFace);
    if (eyes) said.push(eyes);
  }
  const face = faceWord(s);
  if (face) said.push(`表情是${face}`);
  if ((s.face.TongueOut ?? 0) > 0.3 && !/舌/.test(face ?? ""))
    said.push("吐着舌头");
  return said;
}
// What her eyes are on, if it is not the player nor straight ahead. Nobody
// sees them from behind.
function eyesOn(s: Stand, toFace: Vec): string | undefined {
  if (!s.gaze || angle(s.head.front, toFace) > away) return;
  if (angle(s.gaze, toFace) < 25 || angle(s.gaze, s.head.front) < 12) return;
  for (const side of sides)
    if (angle(s.gaze, sub(s.palm[side], s.joint.head)) < 15)
      return `看着自己的${her[side]}手`;
  const { front, up } = s.head;
  const aside = dot(s.gaze, cross(up, front));
  const high = dot(s.gaze, up);
  return Math.abs(aside) > Math.abs(high)
    ? `眼睛看向${her[aside > 0 ? "left" : "right"]}边`
    : `眼睛看向${high > 0 ? "上" : "下"}面`;
}
