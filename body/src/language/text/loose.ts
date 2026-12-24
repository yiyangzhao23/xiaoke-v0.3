// Reads the text of a line as JSON, also when it is not quite as it should be. What
// the line means is read in ../line.
import { number } from "./values.ts";

// A line may come as text, and nobody has checked it: it is cut short, its
// quotation marks are missing, a word stands where a name belongs. What can be
// read of it is read.
export function parse(text: string): unknown {
  // Quotation marks inside a drawing are often left as they are.
  const body = text
    .trim()
    .replace(
      /("(?:draw|drawing|board|paper|sheet)"\s*:\s*")(\s*<.*>)(\s*")/s,
      (_, before, svg: string, after) =>
        before + svg.replace(/\\"|"/g, "'").replace(/\n/g, " ") + after,
    );
  if (!body.startsWith("{")) return { do: body };
  try {
    return JSON.parse(body);
  } catch {
    return loosely(body);
  }
}
function loosely(text: string): Record<string, unknown> {
  // Marks, words in quotation marks, and words without them.
  const pieces =
    text.match(/[{}[\]:,]|"(?:\\.|[^"\\])*"?|'[^']*'?|[^\s{}[\]:,"']+/gs) ?? [];
  let i = 0;
  const word = () => {
    const piece = pieces[i++];
    if (/^["']/.test(piece))
      return piece
        .replace(/^["']|["']$/g, "")
        .replace(/\\n/g, "\n")
        .replace(/\\(.)/g, "$1");
    // "bend x2" without its marks is still one word.
    let all = piece;
    while (/^[^{}[\]:,"']/.test(pieces[i] ?? "")) all += ` ${pieces[i++]}`;
    return all;
  };
  const value = (): unknown => {
    if (pieces[i] === "{") return (i++, object());
    if (pieces[i] === "[") return (i++, list());
    const bare = !/^["']/.test(pieces[i]);
    const said = word();
    if (!bare) return said;
    return said === "null"
      ? null
      : said === "true" || said === "false"
        ? said === "true"
        : (number(said) ?? said);
  };
  const list = () => {
    const all: unknown[] = [];
    while (i < pieces.length && pieces[i] !== "}") {
      if (pieces[i] === "]") return (i++, all);
      if (/^[:,]$/.test(pieces[i])) i++;
      else all.push(value());
    }
    return all;
  };
  const object = (whole = false) => {
    const all: Record<string, unknown> = {};
    let last = "";
    while (i < pieces.length) {
      const piece = pieces[i];
      if (piece === "}" || piece === "]") {
        // The line itself goes on to its end.
        if (!whole && piece === "]") return all;
        i++;
        if (!whole) return all;
      } else if (/^[{[:,]$/.test(piece)) i++;
      else {
        const name = word();
        if (pieces[i] === ":") {
          i++;
          if (i >= pieces.length || /^[}\],:]$/.test(pieces[i])) continue;
          all[(last = name)] = value();
        } else {
          // A word where a name belongs goes with the word before it: "x3"
          // says more about it, and "wink" is one more.
          const to = typeof all[last] === "string" ? last : "do";
          const more = /^([x×]?\s*[\d.]+|left|right)$/i.test(name);
          all[to] = [all[to], name].filter(Boolean).join(more ? " " : ", ");
        }
      }
    }
    return all;
  };
  return object(true);
}
