// The questions that she or the page asks, one at a time over the picture.

/** Before the first game: how to talk while playing. */
export const talkWhilePlaying = {
  title: "玩的时候，直接跟我说话？",
  how: "戴上耳机，边玩边说，不用按任何键。",
  asksFirst: "浏览器会先问你能不能用麦克风。",
  auto: "好，直接说",
  autoAsks: "好，用麦克风",
  hold: "还是按住说",
  type: "先打字",
} as const;

/** Before she goes. */
export const quit = {
  title: "要退出小可吗？",
  notKept: "刚才说的话不会留下来。",
  yes: "退出",
  no: "再待一会儿",
} as const;

/** A note on what was said last. */
export const mark = {
  title: "记下了",
  write: "想说什么，就写一句，不写也行。",
  yes: "好",
  no: "不写了",
} as const;

/** All that was said since the page was opened. */
export const lines = {
  title: "刚才说的",
  label: "这次说过的话",
  who: { you: "你", her: "小可" },
  notKept: "只留到你退出为止，不会存下来。",
  close: "关上",
} as const;

/** Where a recorded talk is; the place itself follows. */
export const recorded = "这次的对话记下来了，存在运行小可的电脑上：";

/** The key has nothing left to spend. */
export const money = {
  title: "这把 Key 的额度用完了",
  what: "Key 是别人给的，就请对方加一点。是你自己的，去 OpenRouter 看看余额，还有这把 Key 的上限。",
  done: "加好了，继续",
  other: "换一把 Key",
  go: "去 OpenRouter",
} as const;

/** Before the system asks whether she may use the mouse. */
export const permit = {
  title: "第一次帮你点，要先问过系统",
  twice:
    "接下来系统会问两次：能不能用鼠标，能不能看屏幕。两次都是问“小可”。不帮你点的时候，我不会用到它们。",
  notYet: "允许以后我还不会动。我会先指给你看要点哪里，再问你一次。",
  yes: "好，去允许",
  no: "算了",
} as const;

/** Before she uses the mouse. The task is the title. */
export const confirm = {
  picture: "你选的游戏窗口现在的样子",
  types: (texts: readonly string[]): string =>
    `要打的字：${texts.map((t) => `“${t}”`).join("、")}`,
  hand: "我会借用一下鼠标。点完把手拿开，我说一声再动；你一动鼠标我就停。",
  here: "要在这里点，说“好”不算。一分钟没点，我就不动。",
  yes: "帮我点",
  no: "不用了",
} as const;
