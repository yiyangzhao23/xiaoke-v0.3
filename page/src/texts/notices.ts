// Everything that can go wrong, in the words the player sees and hears. What
// the button does is in app: each part there has its own `fixes`.
//   say    what happened, on the page
//   act    the one thing to press
//   aloud  the same, short enough to say over a game; said once
//   now    what is true of her watching from here on, for the status line
//   blind  she is no longer looking at the game
//   reads  her words stay above it, to be read
//   stuck  she cannot answer at all until it is settled
// The voice itself needs the network, so the aloud lines are synthesised once,
// when a voice is chosen, and kept on this computer. They are in aloud.json,
// which the program reads too.
import aloud from "../../../internal/talk/lines/aloud.json" with { type: "json" };
/** One of them. */
export type Notice = {
  readonly say: string;
  readonly act: string;
  readonly aloud?: string;
  readonly now?: string;
  readonly blind?: boolean;
  readonly reads?: boolean;
  readonly stuck?: boolean;
};
/** Their names. */
export type NoticeId = keyof typeof all;
/** What the button says when there is nothing to do but to read it. */
export const understood = "知道了";
const all = {
  offline: {
    say: "连不上 OpenRouter，我暂时答不了话，也看不懂画面。先看看网络。",
    act: "再试一次",
    now: "连不上网",
    blind: true,
    stuck: true,
  },
  slow: {
    say: "刚才等了太久，这句没回上来。",
    act: "再问一遍",
  },
  busy: { say: "服务那边出了点问题，这句没回上来。", act: "再问一遍" },
  noMoney: {
    say: "这把 Key 的额度用完了。",
    act: "怎么继续",
    now: "额度用完了",
    blind: true,
    stuck: true,
  },
  nearCap: {
    say: "这一小时已经花到上限的八成了。",
    act: "改上限",
    reads: true,
  },
  hourCap: {
    say: "这一小时的花费到你设的上限了。",
    act: "改上限",
    now: "到上限了，没在看",
    blind: true,
    stuck: true,
  },
  cameraRefused: {
    say: "浏览器没让我用摄像头，我还看不到你。",
    act: "怎么打开",
  },
  cameraNone: { say: "没有找到摄像头。", act: "再找一次" },
  cameraBusy: {
    say: "摄像头打不开，可能别的程序正在用它。关掉那个程序再试。",
    act: "再试一次",
  },
  cameraGone: { say: "摄像头断开了，我看不到你了。", act: "重新打开" },
  modelRefused: {
    say: "OpenRouter 不让这把 Key 用 MODEL，多半是账号的隐私设置，或者你所在的地区。别的模型我还照常用。",
    act: "看账号的设置",
    reads: true,
  },
  allRefused: {
    say: "OpenRouter 不让这把 Key 用 MODEL，我答不了话。多半是账号的隐私设置，或者你所在的地区。",
    act: "看账号的设置",
  },
  signedOut: {
    say: "这把 Key 不能用了，要换一把，或者重新登录。",
    act: "去换",
    now: "Key 不能用了",
    blind: true,
    stuck: true,
  },
  loginRefused: { say: "没有登录成功，可能是点了取消。", act: "再登录一次" },
  keyBad: { say: "这个 Key 用不了，看看是不是没有复制全。", act: "重新填" },
  micBlocked: { say: "我用不了麦克风，先打字也行。", act: "怎么打开" },
  micGone: {
    say: "找不到麦克风，耳机是不是掉了？",
    act: "再找一次",
  },
  unheard: {
    say: "有声音，可我没听清。离麦克风近一点再说一次。",
    act: understood,
  },
  noSound: {
    say: "麦克风里一点声音都没有。它是不是静音了，或者换成了别的？",
    act: "再试一次",
  },
  earNone: {
    say: "这台电脑运行不了听写，我听不了你说话。打字我都看得到。",
    act: understood,
  },
  noVoice: { say: "我的声音出不来，先看字吧。", act: "再试一次", reads: true },
  voiceRefused: {
    say: "OpenRouter 不让这把 Key 用我现在的声音，先看字吧。换一个声音多半就好。",
    act: "换声音",
    reads: true,
  },
  shareRefused: {
    say: "没有选窗口，我还看不到你的游戏。",
    act: "重新选",
    now: "没在看",
    blind: true,
  },
  shareBlocked: {
    say: "系统不让浏览器共享窗口，要在系统设置里允许一次。",
    act: "怎么打开",
    now: "没在看",
    blind: true,
  },
  gameClosed: {
    say: "游戏窗口关掉了，我就先不看了。",
    act: "选别的窗口",
    now: "没在看",
    blind: true,
  },
  black: {
    say: "游戏画面传过来是黑的，换成窗口模式多半就好。",
    act: "重新选",
    now: "看不到画面",
    blind: true,
  },
  actBlocked: {
    say: "系统还没允许我用鼠标。",
    act: "怎么打开",
  },
  avatarFailed: { say: "我的形象没下载完。", act: "继续下载" },
  avatarFile: { say: "这个文件不是能用的人物形象。", act: "换一个文件" },
  diskFull: { say: "磁盘空间不够，先腾出一些。", act: "继续下载" },
  notCleared: {
    say: "没能退出登录，Key 可能还存在这台电脑上。",
    act: "再试一次",
  },
  notSaved: {
    say: "这台电脑没能记住 Key，下次打开要再填一次，或者再登录。",
    act: understood,
  },
};
const spoken: Readonly<Record<string, string>> = aloud;
/** Every notice, with what is said aloud. */
export const notices = Object.fromEntries(
  Object.entries(all).map(([id, n]) => [id, { ...n, aloud: spoken[id] }]),
) as Record<NoticeId, Notice>;
/** The button that puts one away, on the page and for a screen reader. */
export const dismiss = { label: "先不管", long: "先不管它" } as const;
