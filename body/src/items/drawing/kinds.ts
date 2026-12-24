// What a drawing is once it is taken apart: strokes in their order, and how the
// shapes look that they belong to. drawing.ts makes it of SVG; the page in her hands
// (../../three-vrm/page.ts) shows it.
//
// A place on the page is in metres from its middle, x to the right for whoever
// reads it, y up.
export type Point = readonly [number, number];
export type Stroke = {
  points: Point[];
  long: number; // metres
  begins: number; // the length of all strokes before it
  shape: number; // which of the shapes it belongs to
};
// How the strokes of a shape look.
export type Shape = {
  ink?: string; // of its lines
  wide: number;
  dash: number[];
  ends: "butt" | "round" | "square";
  corners: "miter" | "round" | "bevel";
  fill?: string; // there as soon as its outline is through
  holes: boolean; // where it lies on itself it is open
  shows: { ink: number; fill: number }; // 0 is clear, 1 covers
  words?: Words; // instead of its lines, which only say where the pen goes
};
export type Words = {
  text: string;
  // From letters of height 1 that begin at 0, 0, y down, to the page.
  to: Turn;
  from: "start" | "middle" | "end"; // what of them is at 0
  bold: boolean;
  slanted: boolean;
};
export type Drawing = { strokes: Stroke[]; shapes: Shape[]; long: number };
// Moving, turning and scaling in one: x' = a x + c y + e, y' = b x + d y + f, as in
// SVG.
export type Turn = readonly [number, number, number, number, number, number];
