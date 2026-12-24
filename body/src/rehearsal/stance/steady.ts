// When the line about her is worth telling again.

/**
 * The line changes only when she does: not for a blink, and not for what she
 * passes through, unless a movement goes on for several looks. Looks and not
 * seconds: a page in the background has only one a second.
 */
export function steady(): (now: number, line: string) => string | undefined {
  let said = "";
  let before = "";
  let last = -Infinity;
  let moving = 0; // so many looks in a row were each another
  // The line at this moment, in seconds: what is to be told, or nothing.
  return (now, line) => {
    moving = line === before ? 0 : moving + 1;
    before = line;
    if (line === said || now - last < 1) return undefined;
    if (moving && moving < 4) return undefined;
    last = now;
    return (said = line);
  };
}
