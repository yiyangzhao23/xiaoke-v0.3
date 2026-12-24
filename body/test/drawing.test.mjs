// A drawing as the ways of a pen, against lengths and places that can be worked
// out by hand.
import assert from "node:assert/strict";
import { test } from "node:test";
import { belonging, belongings, drawingOf, reached } from "../src/index.ts";

// Chords 0.1 mm beside these curves are up to 0.3 % shorter than they.
// A page on which one unit of a drawing 100 wide is one millimetre.
const page = [0.1 / 0.9, 0.1 / 0.9];
const mm = 0.001;
const of = (svg) => drawingOf(svg, page);
const near = (a, b, within, what = "") =>
  assert.ok(Math.abs(a - b) <= within, `${what} ${a}, not ${b}`);
const at = ([x, y], [u, v]) => {
  near(x, (u - 50) * mm, 2e-5, "x");
  near(y, (50 - v) * mm, 2e-5, "y");
};

test("every shape is as long as it is, and begins and ends where it does", () => {
  const known = [
    ['<line x1="10" y1="20" x2="40" y2="60"/>', 50, [10, 20], [40, 60]],
    ['<circle cx="50" cy="50" r="20"/>', 40 * Math.PI, [50, 30], [50, 30]],
    ['<rect x="10" y="10" width="30" height="20"/>', 100, [10, 10], [10, 10]],
    [
      '<rect x="0" y="0" width="40" height="40" rx="10"/>',
      80 + 20 * Math.PI,
      [10, 0],
      [10, 0],
    ],
    ['<polyline points="0,0 30,0 30,40"/>', 70, [0, 0], [30, 40]],
    ['<polygon points="0,0 30,0 30,40"/>', 120, [0, 0], [0, 0]],
    ['<path d="M10 10h20v-5H5z"/>', 20 + 5 + 25 + Math.hypot(5, 5), [10, 10]],
    ['<path d="M0 50a50 50 0 01100 0"/>', 50 * Math.PI, [0, 50], [100, 50]],
    ['<path d="M50 0A50 50 0 0 0 50 100"/>', 50 * Math.PI, [50, 0], [50, 100]],
    // A parabola: its length from 0 to 1 is known.
    ['<path d="M0 0Q50 100 100 0"/>', 147.894, [0, 0], [100, 0]],
    ['<path d="M0 0q50 100 100 0"/>', 147.894, [0, 0], [100, 0]],
    [
      '<path d="M0 0C33.3333 66.6667 66.6667 66.6667 100 0"/>',
      147.894,
      [0, 0],
      [100, 0],
    ],
  ];
  for (const [svg, long, first, last] of known) {
    const { strokes, long: all } = of(svg);
    assert.equal(strokes.length, 1, svg);
    near(all / mm, long, 0.003 * long, svg);
    at(strokes[0].points[0], first);
    if (last) at(strokes[0].points.at(-1), last);
  }
});

test("a curve that goes on is as smooth as one that says it all", () => {
  const a = of('<path d="M10 80C40 10 65 10 95 80S150 150 180 80"/>');
  const b = of('<path d="M10 80C40 10 65 10 95 80C125 150 150 150 180 80"/>');
  near(a.long, b.long, 1e-9);
  const c = of('<path d="M10 80Q52 10 95 80T180 80"/>');
  const d = of('<path d="M10 80Q52 10 95 80Q138 150 180 80"/>');
  near(c.long, d.long, 1e-9);
});

test("the pen lifts between the parts of a path, and they follow each other", () => {
  const { strokes, shapes } = of(
    '<path d="M0 0L10 0M20 0L30 0 30 10"/><line x1="0" y1="50" x2="5" y2="50"/>',
  );
  assert.deepEqual(
    strokes.map((s) => [Math.round(s.long / mm), Math.round(s.begins / mm)]),
    [
      [10, 0],
      [20, 10],
      [5, 30],
    ],
  );
  assert.deepEqual(
    strokes.map((s) => s.shape),
    [0, 0, 1],
  );
  assert.equal(shapes.length, 2);
  assert.equal(reached(strokes[1], 9 * mm).length, 0);
  at(reached(strokes[1], 25 * mm).at(-1), [30, 5]);
  assert.equal(reached(strokes[1], 1), strokes[1].points);
});

test("groups move, turn and colour what is in them", () => {
  const { strokes, shapes } = of(
    `<g transform="translate(50 50) rotate(90) scale(2)" stroke="red" opacity=".5">
       <g fill="blue"><path style="stroke-width:1;opacity:0.5" d="M0 0L10 0"/></g>
     </g><path d="M0 0L1 0"/>`,
  );
  at(strokes[0].points[1], [50, 70]);
  const [first, second] = shapes;
  assert.equal(first.ink, "red");
  assert.equal(first.fill, "blue");
  near(first.wide, 2 * mm, 1e-9);
  near(first.shows.ink, 0.25, 1e-9);
  assert.equal(second.fill, undefined);
  assert.equal(second.ink, "#2b2836");
  near(second.wide, 3 * mm, 1e-9);
});

test("a wide drawing is seen whole on a high page, in its middle", () => {
  const { strokes } = drawingOf(
    '<svg viewBox="0 0 200 100"><path d="M0 0L200 100"/></svg>',
    [0.3, 0.4],
  );
  const [[ax, ay], [bx, by]] = strokes[0].points;
  near(ax, -0.135, 1e-9);
  near(ay, 0.0675, 1e-9);
  near(bx, 0.135, 1e-9);
  near(by, -0.0675, 1e-9);
});

test("what is still being written grows and does not change", () => {
  const whole =
    '<svg viewBox="0 0 80 80"><g stroke="#123456"><path d="M1 1L20 20 40 5"/><circle cx="40" cy="40" r="9"/><text x="5" y="60">你好 a&lt;b</text></g></svg>';
  const all = of(whole);
  assert.equal(all.shapes.length, 3);
  assert.equal(all.shapes[2].words.text, "你好 a<b");
  let most = 0;
  for (let i = 0; i <= whole.length; i++) {
    const some = of(whole.slice(0, i));
    assert.ok(some.shapes.length >= most);
    most = some.shapes.length;
    if (i > whole.indexOf("<path"))
      assert.deepEqual(some.strokes, all.strokes.slice(0, some.strokes.length));
  }
  assert.equal(most, 3);
});

test("nothing in it runs or loads, and nothing stops it", () => {
  const { shapes, strokes, long } = of(
    `<script>alert(1)</script><defs><path d="M0 0L9 9"/></defs><!-- <path d="M0 0L9 9"/> -->
     <image href="https://a/b.png"/><use href="#x"/>
     <path fill="url(#g)" d="M0 0L10 0 bad 5"/><path stroke="expression(1);x" d="M0 0L10 0"/>
     <path d="M0 0L1e999 0"/><path d="nothing"/><circle r="-1"/><rect width="5"/>`,
  );
  assert.equal(shapes.length, 1);
  assert.equal(shapes[0].fill, undefined);
  assert.ok(Number.isFinite(long) && strokes.length === 1);
  const begun = performance.now();
  of("<path d='".repeat(6000));
  of(`<path d="M0 0${"C1 2 3 4 5 6".repeat(5000)}"/>`);
  assert.ok(performance.now() - begun < 1000);
});

test("what she has with her fits its own measures", () => {
  assert.deepEqual(
    belongings.things.map((t) => t.id),
    ["board", "marker", "light stick"],
  );
  for (const { id, size, hold, tip, page } of belongings.things) {
    const inside = ([x, y, z]) =>
      Math.abs(x) <= size[0] / 2 + 1e-9 &&
      y >= 0 &&
      y <= size[1] &&
      Math.abs(z) <= size[2] / 2;
    for (const grip of hold) {
      assert.ok(inside(grip.at), id);
      const [p, t] = [grip.palm, grip.tips];
      near(Math.hypot(...p), 1, 0.01, id);
      near(Math.hypot(...t), 1, 0.01, id);
      near(p[0] * t[0] + p[1] * t[1] + p[2] * t[2], 0, 0.01, id);
    }
    if (tip) assert.ok(inside(tip), id);
    if (page) assert.ok(page.size[0] < size[0] && page.size[1] < size[1]);
  }
  assert.throws(() => belonging("sword"));
});
