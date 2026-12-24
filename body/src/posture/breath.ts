// What she does without being asked: she breathes, and her weight goes from one foot
// to the other.
import { ease, mix } from "../maths/index.ts";
import { Follow, type Life } from "../timing/index.ts";

export type Breath = {
  inhale: number; // 0 to 1
  lean: number; // to which foot she leans, in shoulder widths
};
// Gives how that is in each frame. Alive is how much of it there is, 1 as usual.
export function createBreath(
  life: Life,
): (t: number, dt: number, alive: number) => Breath {
  const { random } = life;
  const weight = new Follow([0]);
  const shift = { next: 2, side: 1 };
  let breath = 0;
  return (t, dt, alive) => {
    breath += dt * (life.level > 0.01 ? 0.3 : 0.23) * mix(0.8, 1.25, alive / 2);
    const air = breath % 1;
    const inhale =
      air < 0.42 ? ease(air / 0.42) : 1 - ease((air - 0.42) / 0.58);
    if (t > shift.next) {
      shift.side = -shift.side;
      weight.aim(
        [shift.side * mix(0.035, 0.085, random()) * mix(0.5, 1.2, alive / 2)],
        t,
        mix(1.3, 2.1, random()),
      );
      shift.next = t + mix(4.5, 11, random()) / mix(0.7, 1.4, alive / 2);
    }
    const lean = weight.at(t)[0];
    return { inhale, lean };
  };
}
