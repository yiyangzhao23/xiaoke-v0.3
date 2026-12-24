// The map of what a loaded model has on it, with the notes there are about its
// file (body/data/figures.json).
import type { VRM } from "@pixiv/three-vrm";
import figures from "../../../data/figures.json" with { type: "json" };
import { mapFigure, type FigureMap, type Note } from "../../wears/index.ts";
import { piecesOf } from "./pieces.ts";

const known: Record<string, Note[] | undefined> = figures;

/** The notes about the figure in this file, if there are any. */
export async function notesFor(file: ArrayBuffer): Promise<Note[]> {
  const sum = await crypto.subtle.digest("SHA-256", file);
  const name = [...new Uint8Array(sum)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return known[name] ?? [];
}

/** What she has on her, and where. */
export const readFigure = (vrm: VRM, notes?: Note[]): FigureMap =>
  mapFigure(piecesOf(vrm), notes);
