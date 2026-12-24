// Takes a loaded figure apart into its loose pieces: what each is called in
// the file, which bone it hangs on, where, how large and in which colours. What
// these pieces are is worked out in wears.
import { Mesh, Vector3, type BufferGeometry } from "three";
import type { VRM } from "@pixiv/three-vrm";
import type { Vec } from "../../maths/index.ts";
import { isSkin, type Piece, type Pieces } from "../../wears/index.ts";
import type { Values } from "../human.ts";
import { boundPose, type Bound, type Hung } from "./bound.ts";
import { movesOf } from "./moves.ts";
import { createPaint, materialOf, type ColourAt } from "./paint.ts";

/** All pieces of the model, its joints, and what its face can do. */
export function piecesOf(vrm: VRM): Pieces {
  const bound = boundPose(vrm);
  const paint = createPaint();
  const pieces: Piece[] = [];
  vrm.scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const hung = bound.hung(node);
    if (!hung) return;
    const names = [materialOf(node).name, node.name, node.parent?.name ?? ""];
    const spots = spotsOf(node.geometry, hung, bound.own);
    pieces.push(...piecesIn(spots, names, paint(node)));
  });
  return { pieces, joint: bound.joint, moves: movesOf(vrm) };
}

// ---- the places of a mesh ------------------------------------------------------

// Corners at the same place are one, whatever the texture does there.
type Spots = {
  faces: readonly [number, number, number][]; // by the numbers of their corners
  of: Int32Array; // which spot a corner is at
  point: Vec[]; // where each spot is
  bone: string[]; // and the human bone that holds it
};

// A corner's place in steps of 0.05 mm, 3 m to either side: 17 bits.
const step = (x: number) => Math.round(x * 2e4) & (2 ** 17 - 1);

function spotsOf(
  geometry: BufferGeometry,
  { place, holder }: Hung,
  own: Bound["own"],
): Spots {
  const at: Values = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const corners = Array.from({ length: index?.count ?? at.count }, (_, c) =>
    index ? index.getX(c) : c,
  );
  const same = new Map<number, number>();
  const of = new Int32Array(at.count).fill(-1);
  const point: Vec[] = [];
  const bone: string[] = [];
  const v = new Vector3();
  for (const i of corners) {
    if (of[i] >= 0) continue;
    v.fromBufferAttribute(at, i).applyMatrix4(place);
    const key = (step(v.x) * 2 ** 17 + step(v.y)) * 2 ** 17 + step(v.z);
    let k = same.get(key);
    if (k === undefined) {
      same.set(key, (k = point.length));
      point.push(own(v));
      bone.push(holder(i));
    }
    of[i] = k;
  }
  const faces: [number, number, number][] = [];
  for (let c = 0; c + 2 < corners.length; c += 3)
    faces.push([corners[c], corners[c + 1], corners[c + 2]]);
  return { faces, of, point, bone };
}

// For each spot the one that stands for all that hang together with it.
function joinedBy({ faces, of, point }: Spots): (spot: number) => number {
  const head = Int32Array.from(point, (_, i) => i);
  const root = (i: number) => {
    while (head[i] !== i) i = head[i] = head[head[i]];
    return i;
  };
  for (const [i, j, k] of faces) {
    const a = root(of[i]);
    head[root(of[j])] = a;
    head[root(of[k])] = root(a);
  }
  return root;
}

// ---- its pieces ----------------------------------------------------------------

type Corner = [number, number, number];
type Growing = Piece & { low: Corner; high: Corner };

function piecesIn(spots: Spots, names: string[], colourAt: ColourAt): Piece[] {
  const { faces, of, point, bone } = spots;
  // Her skin is one piece from head to foot: there every bone has its own.
  const skin = isSkin(names);
  const pieceOf = skin ? (spot: number) => bone[spot] : joinedBy(spots);
  const loose = new Map<number | string, Growing>();
  for (const [i, j, k] of faces) {
    const key = pieceOf(of[i]);
    const piece = loose.get(key) ?? empty(names, skin);
    loose.set(key, piece);
    const corners = [point[of[i]], point[of[j]], point[of[k]]] as const;
    const area = areaOf(...corners);
    piece.area += area;
    const on = bone[of[i]];
    piece.bones[on] = (piece.bones[on] ?? 0) + area;
    const colour = colourAt(i, j, k);
    if (colour) piece.colours[colour] = (piece.colours[colour] ?? 0) + area;
    for (const p of corners) widen(piece, p);
  }
  for (const piece of loose.values())
    piece.on = Object.entries(piece.bones).sort((a, b) => b[1] - a[1])[0][0];
  return [...loose.values()];
}

const empty = (names: string[], skin: boolean): Growing => ({
  names,
  skin,
  on: "",
  bones: {},
  low: [Infinity, Infinity, Infinity],
  high: [-Infinity, -Infinity, -Infinity],
  area: 0,
  colours: {},
});
function widen({ low, high }: Growing, p: Vec) {
  for (let n = 0; n < 3; n++) {
    if (p[n] < low[n]) low[n] = p[n];
    if (p[n] > high[n]) high[n] = p[n];
  }
}
function areaOf(a: Vec, b: Vec, c: Vec): number {
  const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return (
    Math.hypot(
      e[1] * f[2] - e[2] * f[1],
      e[2] * f[0] - e[0] * f[2],
      e[0] * f[1] - e[1] * f[0],
    ) / 2
  );
}
