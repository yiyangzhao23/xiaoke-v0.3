# Her body

What 小可 can do with her body, and the short lines in which she says it. A
language model writes one line of JSON; this package reads it, moves her by it, and
tells what she could not do.

```json
{ "do": "wave", "face": "smile" }
```

All commands here are for the root of the repository.

## How a line looks

Every field is optional, and what a line does not mention goes on by itself.

| Field                   | What it says                                 | Example                                   |
| ----------------------- | -------------------------------------------- | ----------------------------------------- |
| `do`                    | a movement by its name                       | `"wave left"`, `"nod x3"`                 |
| `right`, `left`, `both` | a hand: `fingers`, `at`, `move`, `holds`, …  | `{"fingers":"V","at":"cheek"}`            |
| `head`, `body`          | how she holds and moves them, where she goes | `"tilt left 0.5"`, `"turn 90"`, `"kneel"` |
| `eyes`, `face`          | where she looks, what her face does          | `"you"`, `"smile 0.4, shy"`               |
| `feel`                  | how it is done                               | `"slow"`, `{"speed":1.5}`                 |
| `mood`                  | what stays on her face and in her posture    | `"happy"`, `null`                         |
| `feet`, `bpm`, `lasts`  | a dance: steps, beats a minute, seconds      | `{"bpm":128,"lasts":12,"feet":"R L R R"}` |
| `then`                  | one line after the other                     | `[{"head":"up"},{"head":"down"}]`         |
| `draw`                  | SVG or words for her board                   | `"<path d='M20 80L50 20'/>"`              |
| `view`                  | from where the player sees her               | `"side"`, `"closer"`                      |

After a word may stand how much (`0.5`), how often (`x3`) and which side (`left`).
Left and right are her own. A part written as a list goes on by itself, one item a
beat: `"right":[{"at":"up"},{"at":"hips"}]`. `now` stands for what she does already.
The whole language, as the model reads it, is in `data/page.txt` and
`data/more.json`.

To see what a line means, and which of its words are not understood (`ignored`):

```sh
node --import ./checks/lib/typescript.mjs --input-type=module -e '
  import { read } from "./body/src/index.ts";
  console.dir(read({ body: "kneel", head: "tilt left" }), { depth: 6 })'
```

## Adding to it

When the program starts, the JSON files are checked entry by entry. If one is wrong,
the error names the file, the entry and the field.

**A word** for a hand, her head, face, body, feet or eyes is an entry in
`data/score.json`, in the table of that part. Copy the entry that is most like it;
`about` at the top of the file says what the numbers are. `zh` is its Chinese name,
`also` are other names, `rare` puts it among the seldom ones on her page. Then make
the page anew and try the word in a line, as above:

```sh
node body/tools/words.mjs
```

It says how long the page is. The page is sent with every turn of a talk, so it is
kept short: it has 1,900 characters now and may have 2,400 (`most` in
`tools/words.mjs`). When it is full, shorten a sentence there first.

**A movement or a mood** she has from the beginning is an entry in
`data/skills.json`, written like any line, with `zh` and `also`. Its name stands on
the page too, so run `node body/tools/words.mjs` after it.

**A piece**, a longer movement or a dance, is a file in `data/pieces/`: `name`,
`also`, `about` and `line`. It takes no room on the page. She gets it once, at the
next start of the program; after that it belongs to the player's own book, so a piece
that has been changed needs a new name. Check it with

```sh
node --import ./checks/lib/typescript.mjs --test body/test/lines.test.mjs
```

which reads every movement, mood and piece and names the words it does not know.

**A room** is a file in `page/src/place/rooms/`, with its floor, its colours and its
things; `src/room/room.ts` says what the fields mean. Give it a name in `places` in
`page/src/place/`. This test goes from everywhere to every thing in every room:

```sh
node --import ./checks/lib/typescript.mjs --test body/test/way.test.mjs
```

**A thing in her hand** is an entry in `data/belongings.json`: its size in metres, how a
hand takes it (`hold`) and the simple bodies it is made of (`shape`). She takes it by
its name: `{"right":{"holds":"light stick"}}`. Tell her of it in `tools/words.mjs`,
under `draw`. Add its `id` to the list in the last test of this file, which also looks
whether the grips are on the thing:

```sh
node --import ./checks/lib/typescript.mjs --test body/test/drawing.test.mjs
```

## Where things are

Each folder in `src/` is one module, used only through its `index.ts`. A folder may
use those above it in this table, never those below it.

| Folder            | What it does                                                                 |
| ----------------- | ---------------------------------------------------------------------------- |
| `maths`, `json`   | vectors and rotations; giving JSON its types                                 |
| `score`           | what a line means, in numbers: the types that the others share               |
| `timing`          | springs, beats, and the small chance in what she does                        |
| `figure`, `wears` | her measures; what she wears, and its names                                  |
| `room`            | the things in a room, the way round them, the room in words                  |
| `items`           | what she has with her; a drawing as strokes, and her pen                     |
| `language`        | from a line to a score; start at `read.ts`                                   |
| `view`            | from where she is seen, and how near                                         |
| `legs`, `posture` | her feet, knees and seat, where she goes; her trunk and head                 |
| `face`, `arms`    | face and eyes; hands, and what is in them                                    |
| `motion`          | takes lines and says for each moment how she means to be                     |
| `weight`          | what her weight and her muscles make of that; balance, and falling           |
| `rehearsal`       | how she stands, in words; trying a line without showing it                   |
| `three-vrm`       | puts all that on a model in the browser; the only folder that knows three.js |

`body.go` and `mirror.go` give the Go program the files that a model reads, and the
mirror in which she looks at herself. `data/figures.json` has notes for models whose
file does not tell enough about their clothes.

## Checks

```sh
npm run check                                                        # types, structure, format
node body/tools/words.mjs --check                                    # the page is up to date
node --import ./checks/lib/typescript.mjs --test body/test/*.test.mjs   # some minutes
```
