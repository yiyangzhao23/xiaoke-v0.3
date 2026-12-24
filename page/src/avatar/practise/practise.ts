// Lets her practise without being seen: each time in a new sealed worker
// (sealed.ts), which ends when it has answered or when its time is over. What
// comes back may be from a program that a model wrote, so it is only looked at
// as data, and only so much of it.
import type { Came, Job } from "./sealed.ts";

const longest = 200_000; // characters that are taken back
const patience = 15_000; // milliseconds

export type Practised = Came | { failed: string };

/** What becomes of a line, or of a program that makes one. It never rejects. */
export function practise(job: Job): Promise<Practised> {
  return new Promise((done) => {
    const worker = new Worker(new URL("./sealed.ts", import.meta.url));
    const end = (came: Practised) => {
      clearTimeout(late);
      worker.terminate();
      done(came);
    };
    const late = setTimeout(
      () => end({ failed: "it did not come to an end" }),
      patience,
    );
    worker.onerror = (e) => end({ failed: e.message || "it did not begin" });
    worker.onmessage = ({ data }: MessageEvent<unknown>) => end(read(data));
    worker.postMessage(job);
  });
}

function read(data: unknown): Practised {
  if (typeof data !== "string" || data.length > longest)
    return { failed: "it gave too much" };
  try {
    const { line, seconds, text, failed }: Record<string, unknown> =
      JSON.parse(data);
    if (failed !== undefined) return { failed: String(failed).slice(0, 500) };
    if (typeof text === "string" && typeof seconds === "number")
      return { line, seconds, text: text.slice(0, 20_000) };
  } catch {
    // as below
  }
  return { failed: "it gave nothing to read" };
}
