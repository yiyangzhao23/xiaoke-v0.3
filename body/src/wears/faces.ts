// What her face can do: which shapes the file has that can be seen, and which of
// her words for a face it cannot show. The words themselves are in score.json.
import language from "../../data/score.json" with { type: "json" };

export type Faces = {
  // What its face can do that others may not: how she calls it, and what the
  // file calls it. Where there is a word for it, her page has that already.
  faces: { call: string; name: string; does: string; word?: string }[];
  cannot: { word: string; zh: string }[]; // words for a face that it has not
};

// Shapes of the face that many figures lack, by the names most tools give
// them. Only what the words for a face do not already reach. Where there is a
// star, there is one for each side.
const shapes: [call: string, does: string][] = [
  ["TongueOut", "吐舌头"],
  ["CheekPuff", "鼓腮"],
  ["JawOpen", "张大嘴"],
  ["Mouth*", "嘴歪向*边"],
  ["Jaw*", "下巴歪向*边"],
  ["MouthSmile*", "*嘴角笑"],
  ["EyeBlink*", "只闭*眼"],
  ["EyeWide*", "*眼睁大"],
];
const eachShape = shapes.flatMap(([call, does]) =>
  call.includes("*")
    ? [
        [call.replace("*", "Left"), does.replace("*", "左")],
        [call.replace("*", "Right"), does.replace("*", "右")],
      ]
    : [[call, does]],
);
// A name in the file does not mean that anybody sees it. In metres, at the
// corner that moves most: a jaw that moves 3 mm to the side cannot be seen, eyes
// that open by 5 mm can.
const seen = 0.004;

// Her words for a face, as the language has them.
type FaceWord = {
  shapes: Record<string, number>;
  preset: unknown[] | null;
  lids?: number;
  wink?: boolean;
  rare?: boolean;
  zh: string;
};
const faceWords = Object.entries(language.face as Record<string, FaceWord>);
// What a word is about, and not only touches: all of the tongue, but a little
// of the mouth to one side when she thinks.
const about = ({ shapes, wink }: FaceWord) =>
  wink
    ? ["EyeBlinkLeft", "EyeBlinkRight"]
    : Object.keys(shapes).filter((name) => shapes[name] >= 0.9);

/** From how far each shape of the file moves the face, in metres. */
export function facesOf(moves: Record<string, number>): Faces {
  const inFile = (shape: string) =>
    Object.keys(moves).find(
      (n) => n.toLowerCase() === shape.toLowerCase() && moves[n] >= seen,
    );
  const faces = eachShape.flatMap(([call, does]) => {
    const name = inFile(call);
    const word = faceWords.find(([, w]) => about(w).includes(call))?.[0];
    return name ? [{ call, name, does, ...(word && { word }) }] : [];
  });
  // Without the finer shapes a word is shown by a whole face of the file, by
  // the lids, or not at all.
  const fine = !!inFile("MouthSmileLeft");
  const cannot = faceWords.flatMap(([word, w]) => {
    if (w.rare || w.wink || w.lids) return [];
    const shown = fine ? about(w).every(inFile) : !!w.preset;
    return shown ? [] : [{ word, zh: w.zh }];
  });
  return { faces, cannot };
}

/** The sentences about her face for her page. */
export function describeFaces({ faces, cannot }: Faces): string {
  const words = cannot.length
    ? `这张脸做不出：${cannot.map((c) => c.word).join("，")}。`
    : "";
  const raw = faces.filter((f) => !f.word);
  if (!raw.length) return words;
  const can = (call: string) => raw.some((f) => f.call === call);
  const able = shapes.flatMap(([call, does]) => {
    const [left, right] = ["Left", "Right"].map((x) => call.replace("*", x));
    if (!can(left) && !can(right)) return [];
    if (!call.includes("*")) return [`${call} ${does}`];
    if (can(left) && can(right))
      return [`${left}/Right ${does.replace("*", "左/右")}`];
    return can(left)
      ? [`${left} ${does.replace("*", "左")}`]
      : [`${right} ${does.replace("*", "右")}`];
  });
  const list = able.join("，");
  return `${words}你的脸还会，写法是 {"face":{"${raw[0].call}":1}}：${list}。`;
}
