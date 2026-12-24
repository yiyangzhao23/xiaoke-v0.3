// What stands on the first screen while she is there: the sentence at the top,
// the buttons, her words and the window's name. Which of them is shown is
// decided in screens/status.ts and screens/home.ts.

/** The sentence at the top, whole or in pieces that are put together. */
export const status = {
  hears: "我在听",
  handsHeld: "你说，我先不动",
  handsWait: "等你的手离开鼠标",
  handsSoon: "我要动了",
  handsAt: (step: number): string => `我在用鼠标，第 ${step} 步`,
  hearsStill: (what: string): string => `${what}，还在听`,
  hearsToo: (what: string): string => `${what}，也在听`,
  pausedHears: "没在看，在听你说",
  pausedThinks: "没在看，让我想想",
  pausedDeaf: "暂停了，没在看，也没在听",
  paused: "暂停了，没在看",
  held: "没在看",
  watches: "正在看你的游戏",
  andYou: "，也看得见你",
  andHears: "，也在听",
  asks: (what: string): string => `${what}，等你点一下`,
  thinksToo: (what: string): string => `${what}，让我想想`,
  thinks: "让我想想",
  speaks: "我在说",
  seesYou: "，看得见你",
  toldNotTo: "先不听了",
  byItself: "我在听，直接说就行",
  here: "我在",
} as const;

/** The name of the window, seen in the list of windows during a game. */
export const title = {
  usual: "小可",
  trouble: (what: string): string => `小可：${what}`,
  asks: "小可：等你点一下",
  acts: "小可：正在用鼠标",
  watches: "小可：正在看你的游戏",
} as const;

/** What is always there. */
export const frame = {
  her: "小可",
  mark: "记一下",
  markTitle: "给刚才那一句做个记号",
  settings: "设置",
  quit: "退出",
  quitLabel: "退出小可",
  words: "刚才的对话",
  you: "摄像头里的你",
  cameraOff: "关掉摄像头",
  cameraOn: "开摄像头",
  typeLabel: "打字和小可说",
  typeHint: "也可以打字",
  send: "发送",
  play: "陪我玩",
} as const;

/** The button to talk with, by what it does now. */
export const talk = {
  readies: "等一下…",
  release: "松开就发",
  hold: "按住说话",
  holdTitle: "按住鼠标，或者选中后按住空格",
  none: "用麦克风",
  listen: "继续听",
  deaf: "先别听",
} as const;

/** During a game. */
export const game = {
  pause: "暂停",
  resume: "继续看",
  stop: "不看了",
} as const;

/** What she waits for: a thing, or only a time. */
export const waits = {
  for: (what: string): string => `在等：${what}`,
  until: (time: string): string => `定了时间：${time}`,
  title: "点一下就不等了",
} as const;

/** While she uses the mouse. */
export const hands = {
  wait: "手离开鼠标，我就开始。",
  stopByWord: "你动一下鼠标，或者说“停”，我也会停。",
  stopByHand: "你动一下鼠标，我也会停。",
  never: "不用了",
  stop: "停下",
} as const;

/** This talk is being written down, in this place. */
export const records = (where: string): string =>
  `● 正在记录说过的话和动作，不录音，存在运行小可的电脑上：…/${where}`;
/** The button that shows all that was said. */
export const earlier = "刚才说的";
