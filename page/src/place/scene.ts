// What is seen until she is there: the inside of a silk cocoon with an opening of
// light. How far it is open is what the light says about her: closed before she
// arrives, wide when she listens, narrow while she thinks.

/** How she is, for whatever shines. */
export type Light = "closed" | "rest" | "listen" | "think" | "speak" | "away";
const openness: Record<Light, number> = {
  closed: 0,
  rest: 0.62,
  listen: 1,
  think: 0.34,
  speak: 0.78,
  away: 0.16,
};

export type Scene = {
  light(state: Light): void;
  /** While she is on her way the cocoon opens with the download, from 0 to 1. */
  arriving(part: number): void;
};

/** Draws the cocoon on that canvas, whenever something changes. */
export function createScene(canvas: HTMLCanvasElement): Scene {
  const g = canvas.getContext("2d")!;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let open = 0;
  let goal = 0;
  let from = 0;
  let begun = 0;
  let frame = 0;

  // A repeatable unevenness for thread k.
  const wander = (k: number, s: number) => {
    const v = Math.sin(k * 127.1 + s * 311.7) * 43758.5453;
    return v - Math.floor(v) - 0.5;
  };
  function draw() {
    const ratio = Math.min(devicePixelRatio, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const cx = w / 2;
    const top = -h * 0.12;
    const bottom = h * 1.12;
    const half = Math.min(w * 0.42, h * 0.5) * open;

    const wall = g.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, "#39416e");
    wall.addColorStop(0.55, "#232846");
    wall.addColorStop(1, "#0f1220");
    g.fillStyle = wall;
    g.fillRect(0, 0, w, h);

    const edge = (x: number) => {
      g.moveTo(cx, top);
      g.bezierCurveTo(cx + x, h * 0.22, cx + x, h * 0.72, cx, bottom);
    };
    // The opening: a soft glow, then the opening itself.
    const glow = g.createRadialGradient(cx, h * 0.4, 0, cx, h * 0.4, h * 0.8);
    glow.addColorStop(0, `rgba(170, 182, 240, ${0.08 + 0.42 * open})`);
    glow.addColorStop(1, "rgba(170, 182, 240, 0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    if (half > 1) {
      const light = g.createLinearGradient(0, 0, 0, h);
      light.addColorStop(0, "#c9d0f2");
      light.addColorStop(0.45, "#8f9ad6");
      light.addColorStop(1, "#2b3158");
      g.beginPath();
      edge(half * 1.33);
      g.bezierCurveTo(
        cx - half * 1.33,
        h * 0.72,
        cx - half * 1.33,
        h * 0.22,
        cx,
        top,
      );
      g.fillStyle = light;
      g.fill();
    }
    // Silk, pushed aside by the opening and finer towards it.
    for (const side of [-1, 1])
      for (let k = 0; k < 64; k++) {
        const u = k / 64;
        const x =
          half * 1.33 + u ** 1.35 * w * 0.95 + wander(k, side) * 16 * (0.3 + u);
        g.beginPath();
        g.moveTo(cx + side * x * 0.12 * (1 + wander(k, 3)), top);
        g.bezierCurveTo(
          cx + side * x * (1 + wander(k, 5) * 0.12),
          h * (0.22 + wander(k, 7) * 0.12),
          cx + side * x * (1 + wander(k, 9) * 0.12),
          h * (0.72 + wander(k, 11) * 0.12),
          cx + side * x * 0.12,
          bottom,
        );
        g.lineWidth = 0.6 + (wander(k, 13) + 0.5) * 1.2;
        g.strokeStyle = `rgba(205, 212, 245, ${(0.34 * (1 - u) ** 1.6 + 0.04) * (0.55 + 0.6 * open)})`;
        g.stroke();
      }
  }
  function step(now: number) {
    const t = still.matches ? 1 : Math.min(1, (now - begun) / 700);
    open = from + (goal - from) * (1 - (1 - t) ** 3);
    draw();
    frame = t < 1 ? requestAnimationFrame(step) : 0;
  }
  function to(value: number) {
    if (value === goal) return;
    from = open;
    goal = value;
    begun = performance.now();
    if (!frame) frame = requestAnimationFrame(step);
  }
  new ResizeObserver(draw).observe(canvas);
  return {
    light: (state) => to(openness[state]),
    arriving: (part) => to(0.05 + 0.4 * part),
  };
}
