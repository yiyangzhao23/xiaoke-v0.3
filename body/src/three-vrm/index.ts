// @xiaoke/body/three-vrm: puts the core's movements on a three-vrm model, and
// reads from the model what she has on her and how she stands.
//   live      her body on the model, moving
//   measure   what her movements have to know of the model
//   read      what she has on her, and how she stands
//   things    what is in her hands
//   human.ts  what all of these ask the model
export { type LiveBody, createLiveBody, pause } from "./live/index.ts";
export { notesFor, piecesOf, readFigure, readStance } from "./read/index.ts";
export { createHeld, joined, softSpot } from "./things/index.ts";
