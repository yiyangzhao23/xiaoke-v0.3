// What she has on her: taken from the loose pieces of a figure (piece.ts), put
// into a map (map.ts), told in words (describe.ts), and found again as a place
// for a hand (things.ts).
export { type Piece, type Pieces, isSkin } from "./piece.ts";
export { colourName } from "./colours.ts";
export { type FigureMap, type Note, mapFigure } from "./map.ts";
export { describeFigure } from "./describe.ts";
export { type Worn, findThing, thingsOf } from "./things.ts";
