// Makes what a model reads about her body from the language itself:
// body/data/page.txt, which is always there, and body/data/more.json,
// which it can ask for by topic. With --check it only says whether they are
// up to date. A word is changed in score.json, a movement or a mood in
// skills.json; only the sentences round them are here.
//
//   node body/tools/words.mjs [--check]
import { readFile, writeFile } from "node:fs/promises";

const folder = new URL("../data/", import.meta.url);
const json = async (name) =>
  JSON.parse(await readFile(new URL(name, folder), "utf8"));
const score = await json("score.json");
const skills = await json("skills.json");
const view = await json("view.json");

const common = (table) =>
  Object.entries(table)
    .filter(([, v]) => !v.rare)
    .map(([name]) => name)
    .join(" ");
// Most names say what they are; some need a word more, like a place that is
// not on her but in the air.
const told = (table) => {
  const own = Object.entries(table).filter(([, v]) => !v.rare);
  return [
    own
      .filter(([, v]) => !v.say)
      .map(([name]) => name)
      .join(" "),
    ...own.filter(([, v]) => v.say).map(([name, v]) => `${name} ${v.say}`),
  ].join("，");
};
const all = (table, rare = true) =>
  Object.entries(table)
    .filter(([, v]) => rare || !v.rare)
    .map(([name, v]) => `${name} ${v.zh}`)
    .join("，");
const facing = Object.keys(score.facing).join(" ");
// All her words are always before her, also the ones she seldom needs: only
// how to write something in detail has to be asked for.
const rare = (table) => {
  const own = Object.keys(table).filter((name) => table[name].rare);
  const words = own.filter((name) => !name.includes(" ")).join(" ");
  return [words, ...own.filter((name) => name.includes(" "))]
    .filter(Boolean)
    .join("，");
};
const others = ["fingers", "at", "move", "head", "eyes", "face", "body"]
  .map((part) => [part, rare(score[part])])
  .concat([
    ["feet", Object.keys(score.feet).join(" ")],
    ["view", rare(view)],
  ])
  .filter(([, names]) => names)
  .map(([part, names]) => `${part} ${names}`)
  .join("；");
// What people ask for and she cannot do yet.
const cannot = (score.cannot ?? []).join("、");

const page = `你站着，全身能动。没写的身体自己做，姿势会留住。左右是你自己的。
right、left、both 双手。只写一只，另一只放下。说话不用动手：
fingers：${told(score.fingers)}，或从拇指起五个数，0 弯 9 直
at：${told(score.at)}，或身上的东西
palm 掌心、tips 指尖朝：${common(score.facing)}
move：${common(score.move)}
head：${common(score.head)}
eyes：${told(score.eyes)}
face：${common(score.face)}
body：${told(score.body)}
feel：${common(score.feel)}
up out forward down 是手臂伸直，可以连：up+out。词后可加 0.5（轻点）、x3（几下）、left。
now 是现在样子，只改右手：{"do":"now","right":{"at":"out"}}
mood 心情，会留：${common(skills.moods)}
view 对方从哪看你：${common(view)}
少用的，写法一样：${others}
练过的动作，{"do":"名字"}：${Object.keys(skills.moves).join(" ")}
${cannot && `还不会：${cannot}。\n`}draw 拿出画板画，画完转给对方看，100×100 SVG：{"draw":"<path d='M20 80L50 20'/>"}
holds 手里拿着：{"right":{"holds":"light stick"}}，null 收起来
跳舞手脚都动，每样一串，一拍一个，lasts 秒数。
feet：R L 右左，B 双脚，^ 离地，~ 不动，同一只连着写是单脚跳：
{"bpm":128,"lasts":12,"feet":"R L R R L R L L","right":[{"at":"up"},{"at":"hips"}]}
`;

const line = (entry) => {
  const { zh: _, also: __, rare: ___, ...rest } = entry;
  return JSON.stringify(rest);
};
const more = {
  fingers: `手形 fingers：${all(score.fingers)}。
也可以写五个数字，从拇指到小指，0 弯 9 直："09900" 就是 V。要更细：{"digits":"09900","fan":0.4,"hook":0,"pinch":0,"opposed":0}。fan 是分开多少，hook 是只弯外面的关节，pinch 是拇指和食指捏上，opposed 是拇指在对面，都是 0 到 1。也可以从一个手形改起：{"shape":"V","fan":0.3}。`,
  places: `位置 at：${all(score.at)}。
也可以写数字 [外侧, 上, 前]，从两肩正中量起，1 是一个肩宽：[0.8,0.2,1] 是身前偏外、比肩高一点。也可以从一个位置挪开：["cheek",0.2,0,0.1]，或从现在的地方挪开：["now",0,0.2,0] 高一点。
你的手能放到自己身上的每样东西和手脚上，弯腰、蹲、抬脚身体自己来："left 鞋"、"裙子上的蝴蝶"、"left knee"。
hand 是碰到另一只手，wrist 是另一只手的手腕：{"both":{"fingers":"flat","at":"hand"}} 两掌相合，"hand+mouth" 是合在嘴前，{"right":{"fingers":"fist","at":"hand"}} 是拳头碰手掌。
up、out、forward、down 是手臂伸直的方向，"up 0.6" 是只伸六成。
across 是另一侧：右手写 "shoulder across" 就搭在左肩上。用 + 连两个是它们中间。
with 是手的哪一部分放在那里：tip 指尖，fingers 手指，palm 手掌，back 手背，knuckles 拳面。
palm 掌心、tips 指尖、elbow 手肘朝哪：${facing}（you 是对方，me 是你自己，in 是朝身体中间，out 是朝外），或数字 [外侧, 上, 前]。
手写成 null 就是放下。`,
  moves: `手怎么动 move：${all(score.move)}。后面可以加 x3。
要更细：{"do":"wave","rate":1.5,"times":4}，rate 是每秒几下。也可以自己定：side 小臂左右摆、wrist 手腕左右、bend 手腕弯、twist 转、curl 手指弯，单位是度（curl 是 0 到 1）；x 外、y 上、z 前、in 朝里，单位是肩宽。加 "pulse":true 是去一下就回来。
头 head：${all(score.head)}。
上身 body：${all(score.body)}。`,
  face: `表情 face：${all(score.face)}。可以写两个，后面加 0.5 就轻一半。也可以写 {"smile":0.4,"shy":0.6}，或直接写脸上的形状 {"MouthPucker":0.6,"BrowInnerUp":0.4}。
眼睛 eyes：${all(score.eyes)}，或 [左右, 上下] 几度。`,
  draw: `画板 draw：里面只写 SVG 的内容，不写外面的 <svg>。画面是 100×100，左上角是 0,0。属性用单引号，整行写在一行里。
线条默认黑色、圆头、粗 3、不填色，要别的自己写，例如 fill='white' stroke='red' stroke-width='2'。能用 path、line、polyline、polygon、rect、circle、ellipse、text、g。
按你写的顺序一笔一笔出现，后写的盖住先写的。画得大一点、简单一点，二十笔以内。只想写字，直接写字就行：{"draw":"你好"}。
画的时候画板朝着你自己，对方只看得见背面，画完才转过去。两只手举着；后面的话要用一只手，另一只手还举着。过十几秒自己收起来，要马上收就写 {"draw":null}。
手里拿东西 holds：light stick 荧光棒。从背后拿出来，一直拿着，手照样能挥、能举；{"right":{"holds":null}} 收起来。两只手要碰在一起的动作，她先收起来，做完再拿。`,
  book: `练过的动作，写法和你写的一样，可以照着改：
${Object.entries(skills.moves)
  .map(([name, v]) => `${name} ${v.zh} ${line(v)}`)
  .join("\n")}
只改一处就加一处：{"do":"wave","left":{"at":"mouth"}}。
心情 mood：
${Object.entries(skills.moods)
  .map(([name, v]) => `${name} ${v.zh} ${line(v)}`)
  .join("\n")}`,
  exact: `数字和词可以混着写。
head：[转, 抬, 歪]，几度，正数是你的左边、上面、左边；转最多 58，抬 34，低 42，歪 28。
body：{"lean":前倾,"side":侧,"turn":转,"chest":挺胸} 几度，{"hips":腰往旁边,"shoulders":耸肩,"rise":身子高低} 几个肩宽。
转身写几度都行，正数往你的左边，小的只转上身，大的脚跟着走："turn 90"、"turn right 180"。turn away、turn side、turn back 是朝哪边，不管现在朝哪。姿势十几秒后自己放松，蹲着更久；跪着、坐着和朝向一直留着，直到写别的。跪着坐着手和头照样能动，也能原地转；要走要跳，她自己先站起来。step、closer、back、jump 后面写几步、几下：x2。jump 可以和 turn、left 一起写。
feel：{"speed":1,"size":1,"soft":1,"life":1}，1 是平常，2 是加倍，soft 小就利落，life 是余劲和弹性。
每样都能写成一串：手、头、body、feet、face、eyes、do，一拍一个，做完从头来，各串长短可以不同。一项里写 "for":2 或 "nod@2" 就占两拍，方括号里的几个合用一拍，"~" 是照旧，null 是放下。不写 bpm 就一个接一个。
脚 feet 可以写成 "R L [R L] R@2 ~ B ^"，也可以写清落在哪：["right out","left across","right back 0.5","left tap","both","left kick"]。${all(score.feet)}，后面的数字是几步。写了 feet，站的地方跟着脚走。
for 是做几秒。then 是接着做的一串，每一步的写法都一样，没写的照上一步。写了 bpm，for 就是几拍，不写就是一拍，每个姿势正好在拍子上到位；repeat 是整串几遍，或者 "lasts":12 让整串一直跳满 12 秒。每一步都写上半身和脚，动作才大。跳舞这样写：
{"bpm":120,"feel":"lively","face":"joy","repeat":2,"then":[{"left":{"at":"up","fingers":"open"},"right":{"at":"hips"},"body":"hip right"},{"right":{"at":"up","fingers":"open"},"left":{"at":"hips"},"body":"hip left"},{"both":{"at":"cheek","fingers":"V"},"head":"tilt","for":2}]}`,
};

const files = {
  "page.txt": page,
  "more.json": JSON.stringify(more, null, 2) + "\n",
};
const long = [...page].length;
const most = 2400; // it is sent with every turn of a talk
if (long > most) {
  console.error(`page.txt has ${long} characters; it may have ${most}`);
  process.exitCode = 1;
}
for (const [name, text] of Object.entries(files)) {
  const file = new URL(name, folder);
  if (!process.argv.includes("--check")) await writeFile(file, text);
  else if ((await readFile(file, "utf8").catch(() => "")) !== text) {
    console.error(`${name} is out of date: node body/tools/words.mjs`);
    process.exitCode = 1;
  }
}
console.log(
  `page.txt ${long} characters;`,
  Object.entries(more)
    .map(([name, text]) => `${name} ${[...text].length}`)
    .join(", "),
);
