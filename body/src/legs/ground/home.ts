// Where each foot belongs when she stands somewhere: beside the other one, further
// apart, or put ahead or behind.
import { degree } from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";
import type { Spot } from "../feet/index.ts";

export type Home = {
  spot: (side: Side, at: Spot) => Spot; // the foot of her who stands there
  under: (side: Side, foot: Spot) => Spot; // where she stands who has a foot there
  // How much further apart her feet are to be, and whether that is next to nothing.
  spread: (by: number) => void;
  closed: () => boolean;
  // Takes that up; for a wide stance only when she has turned and stands. Gives
  // whether her feet belong elsewhere now.
  spreads: (busy: boolean) => boolean;
  // Where a foot is put from there, x to its own side and z ahead. Gives how far
  // that is from where it was put before.
  put: (side: Side, at: Spot) => { moved: number; other: boolean };
};

// Where her feet belong, at first side by side.
export function createHome({ J, W }: Pick<Shape, "J" | "W">): Home {
  let wide = 0; // so much is asked for
  let opens = false; // her feet are on their way far apart, or there
  let spread = 0; // how much further apart her feet are, for each
  const puts: Record<Side, Spot> = { left: [0, 0], right: [0, 0] };
  const spot = (side: Side, [x, z, yaw]: Spot): Spot => {
    const s = side === "left" ? 1 : -1;
    const [x0, , fz] = J[side + "Foot"];
    const [out, before] = puts[side];
    const fx = x0 + s * (spread + out);
    const [c, d] = [Math.cos(yaw * degree), Math.sin(yaw * degree)];
    const along = fz + before;
    // The wider she stands, the further her toes point out.
    const toes = yaw + s * Math.min(40, (16 * spread) / W);
    return [x + fx * c + along * d, z - fx * d + along * c, toes];
  };
  return {
    spot,
    under(side, [x, z, yaw]) {
      const [fx, fz, more] = spot(side, [0, 0, 0]);
      const at = yaw - more;
      const [c, d] = [Math.cos(at * degree), Math.sin(at * degree)];
      return [x - fx * c - fz * d, z + fx * d - fz * c, at];
    },
    spread: (by) => void (wide = by),
    closed: () => wide < 0.1 * W,
    spreads(busy) {
      const far = wide > 2.2 * W;
      if (far && !opens && busy) return false;
      opens = far;
      const other = Math.abs(spread - wide / 2) > 1e-3;
      spread = wide / 2;
      return other;
    },
    put(side, at) {
      const was = puts[side];
      puts[side] = at;
      return {
        moved: Math.hypot(at[0] - was[0], at[1] - was[1]),
        other: at.some((v, i) => Math.abs(v - was[i]) > 1e-3),
      };
    },
  };
}
