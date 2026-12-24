// Asks the program on this computer: one function for each request. Nobody else
// on the page fetches from /api/. What is said while they talk goes over the
// socket instead (page/src/talk). The types of the answers are in messages.ts,
// written from internal/wire.
import type {
  Files,
  KeyLeft,
  NewKey,
  Prefs,
  Settings,
  Slot,
} from "./messages.ts";

/** What came back, or why nothing did: the HTTP status, 0 without an answer. */
export type Answer<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly status: number };
/** The program did not answer at all: there is nothing more to ask it. */
export const unanswered = (a: Answer<unknown>): boolean =>
  !a.ok && a.status === 0;
/** The four services that a player can fill in. */
export type SlotName = "chat" | "hear" | "voice" | "judge";
/** One of them as it is filled in: the key goes only to the program. */
export type FilledSlot = Slot & { readonly key: string };
type NotTaken = { readonly role?: SlotName | ""; readonly why?: string };
/** What came of trying them: taken, or which of them failed and why. */
export type SlotsTried =
  | { readonly ok: true; readonly forgets: boolean } // the key could not be kept
  | ({ readonly ok: false } & NotTaken);
/** A page of the system's settings. */
export type SystemPage = "mic" | "camera" | "screen" | "mouse";

type Ask = {
  readonly method?: "GET" | "PUT" | "POST" | "DELETE";
  readonly json?: unknown;
  readonly file?: Blob;
};
const send = (path: string, { method, json, file }: Ask): Promise<Response> =>
  fetch(path, {
    method,
    ...(file && { body: file }),
    ...(json !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(json),
    }),
  });

// An answer with nothing in it that the page would read.
async function done(path: string, ask: Ask): Promise<Answer<void>> {
  try {
    const { ok, status } = await send(path, ask);
    return ok ? { ok, value: undefined } : { ok, status };
  } catch {
    return { ok: false, status: 0 };
  }
}
async function told<T>(path: string, ask: Ask = {}): Promise<Answer<T>> {
  try {
    const r = await send(path, ask);
    return r.ok
      ? { ok: true, value: (await r.json()) as T }
      : { ok: false, status: r.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

/** All that the page needs to begin: the key's state, choices, models, costs. */
export const getSettings = (): Promise<Answer<Settings>> =>
  told("/api/settings");
/** Changes what is named, and gives all of the player's choices. */
export const putPrefs = (part: Partial<Prefs>): Promise<Answer<Prefs>> =>
  told("/api/prefs", { method: "PUT", json: part });

/** How far the files are that she needs. */
export const getFiles = (): Promise<Answer<Files>> =>
  told("/api/files?avatar=1");
/** Begins to fetch them, or goes on after a failure. */
export const fetchFiles = (): Promise<Answer<Files>> =>
  told("/api/files?avatar=1", { method: "POST" });

/** What the key may still spend. */
export const getKeyLeft = (): Promise<Answer<KeyLeft>> => told("/api/key");
/** Tries a key and keeps it. 400: it is wrong; 402: there is no money on it. */
export const putKey = (key: string): Promise<Answer<void>> =>
  done("/api/key", { method: "PUT", json: { key } satisfies NewKey });
/** Forgets the key. */
export const deleteKey = (): Promise<Answer<void>> =>
  done("/api/key", { method: "DELETE" });

/** Begins to sign in, and gives the page where the player agrees to it. */
export const beginSignIn = (): Promise<Answer<{ readonly url: string }>> =>
  told("/api/signin", { method: "POST" });
/** Waits no longer for that. */
export const cancelSignIn = (): Promise<Answer<void>> =>
  done("/api/signin", { method: "DELETE" });

/** Gives her another voice. */
export const putVoice = (name: string): Promise<Answer<void>> =>
  done(`/api/voices/${encodeURIComponent(name)}`, { method: "PUT" });
/** Lets her learn new movements, or no longer. */
export const putLearns = (on: "on" | "off"): Promise<Answer<void>> =>
  done(`/api/learns/${on}`, { method: "PUT" });
/** Tries the player's own services and, if all of them answer, takes them. */
export async function putSlots(
  slots: Readonly<Record<SlotName, FilledSlot>>,
): Promise<SlotsTried> {
  try {
    const r = await send("/api/slots", { method: "PUT", json: slots });
    if (r.ok)
      return { ok: true, ...((await r.json()) as { forgets: boolean }) };
    return { ok: false, ...((await r.json()) as NotTaken) };
  } catch {
    return { ok: false };
  }
}

/** Keeps another figure for her, from a file of the player's. */
export const putAvatar = (file: File): Promise<Answer<void>> =>
  done(`/api/avatar?name=${encodeURIComponent(file.name)}`, {
    method: "PUT",
    file,
  });
/** Opens a page of the system's settings. */
export const openSystem = (page: SystemPage): Promise<Answer<void>> =>
  done(`/api/system?open=${page}`, { method: "POST" });
/** Ends the program. */
export const quit = (): Promise<Answer<void>> =>
  done("/api/quit", { method: "POST" });
