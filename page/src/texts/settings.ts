// The settings, line by line, and the player's own services at their end.
// What she sees at each level is in sees.ts.

/** Each line of the page: its name, and its choices as [value, label]. */
export const settings = {
  title: "设置",
  quit: "退出小可",
  done: "完成",
  chatty: {
    name: "她话多吗",
    choices: [
      ["quiet", "安静"],
      ["normal", "刚好"],
      ["chatty", "话多（试验）"],
    ],
  },
  talk: {
    name: "怎么说话",
    usually: "平时",
    choices: [
      ["hold", "按住说"],
      ["auto", "自动听"],
    ],
    playing: "玩游戏时",
    choicesPlaying: [
      ["auto", "自动听"],
      ["hold", "按住说"],
    ],
    auto: "自动听的时候，她一直开着耳朵，听到你说话才会发出去。请戴耳机。",
    hold: "按住说的时候，松开手她就听不见了。",
  },
  microphone: {
    name: "麦克风",
    usual: "跟着电脑走",
    away: "（现在不在）",
    try: "打开试试",
    bar: "说句话，这一条会动",
    speak: "说句话看看",
    inUse: (name: string): string => `现在用的是“${name}”。`,
  },
  voice: { name: "声音", try: "听一下", volume: "音量" },
  sees: "她能看见什么",
  place: {
    name: "她在哪里",
    choices: [
      ["stage", "舞台"],
      ["room", "房间"],
    ],
  },
  local: {
    name: "本地模型",
    choices: [
      ["on", "开"],
      ["off", "关"],
    ],
    what: "断网或云端失败时，用浏览器里的小模型回一句。第一次会下载模型，之后可以离线用。",
    ask: "要启用浏览器内本地模型吗？它只在你电脑上运行，不会上传摄像头、屏幕或文字。",
  },
  learns: {
    name: "学新动作（试验）",
    choices: [
      ["off", "关"],
      ["on", "开"],
    ],
    what: "打开以后，你要一个她还不会的动作，她会请一个更强的模型编出来，练好就记住。一个动作最多花 $0.50，不一定每次都像。",
  },
  learnt: {
    name: "她学会的动作",
    ask: (name: string): string => `忘掉“${name}”？要再学一次才会。`,
    forget: "忘掉",
    keep: "留着",
  },
  avatar: { name: "形象", change: "换一个" },
  money: {
    name: "花费",
    today: "今天",
    hour: "这一小时",
    left: "这把 Key 还能花",
    cap: "每小时最多",
  },
  account: { name: "账号", change: "换 Key，或者退出" },
} as const;

/** What is said about the key in the settings, by where it is kept. */
export const keys = {
  keychain: "Key 在系统钥匙串里",
  file: "Key 在只有你能读的文件里",
  session: "Key 只这一次有效",
  somewhere: "有 Key",
  unknown: "读不到这台电脑上存的 Key",
  none: "还没有 Key",
} as const;

/** The four services that the player can fill in for themselves. */
export const services = {
  title: "高级",
  what: "四件事可以分别换服务商和模型。不确定就都留着“自动选好”。",
  names: {
    chat: "聊天和看画面",
    hear: "听懂你说话",
    voice: "她的声音",
    judge: "判断要不要开口",
  },
  usual: "自动选好",
  own: "自己填",
  address: "服务商地址",
  model: "模型",
  speaker: "声音的名字",
  key: "Key",
  sameKey: "不填就用现在这把",
  keptKey: "存在这台电脑上，不再显示",
  judgeOnly:
    "点鼠标之前，也是它先看一眼危不危险。没有量过的模型不能管这件事，所以换了以后她只看、只说，不动鼠标。",
  hearSends:
    "换了以后，你说话的录音会发给这个服务。选“自动选好”，录音不离开这台电脑。",
  save: "保存并试一下",
  trying: "正在试……",
  saved: "试过了，都能用，已经存好。",
  savedNotKey: "试过了，都能用。Key 没能存下来，下次打开要再填一次。",
  failed: (which: string, why: string): string =>
    `${which ? `“${which}”没试通：` : ""}${why}。先不换，还用原来的。`,
} as const;

/** Why a service was not taken; `other` if it is none of these. */
export const servicesFail: Readonly<Record<string, string>> = {
  address: "地址要以 https:// 开头，模型也要填",
  auth: "Key 不对",
  model: "这个账号不能用这个模型",
  noKey: "还没有填 Key",
  money: "余额不够",
  rateLimit: "太频繁了，等一下再试",
  budget: "这一小时到上限了",
  network: "连不上",
  timeout: "等太久没有回应",
  unsaved: "没能存下来",
};
/** The same, for every other reason. */
export const servicesFailOther = "它答得不对，换个模型试试";
