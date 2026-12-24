// From the first start to the first word: the download, the key and signing
// in, and whether the player wants to talk or to type.

/** The figure she comes with. */
export const usual = { name: "破茧", title: "《破茧》，作者阿潼" } as const;

/** While her files are fetched. */
export const meet = {
  title: "小可正在过来",
  failed: "还差一点",
  goesOn: (trouble: string): string => `${trouble}已经下好的不用重来。`,
  size: (megabytes?: number): string =>
    `第一次要下载${megabytes ? ` ${megabytes} MB` : "一些文件"}。`,
  progress: "下载进度",
  figure: `形象${usual.title}。`,
} as const;

/** The key, or signing in for one. */
export const login = {
  title: "你好，我是小可",
  key: "把 OpenRouter 的 API Key 贴在这里，就能开始。",
  checking: "等一下…",
  begin: "开始",
  kept: "Key 只存在这台电脑上。",
  signIn: "没有 Key，用 OpenRouter 登录",
  back: "返回",
  waiting: "正在等你登录",
  agree: "在打开的页面里点同意，就会自动回到这里。",
  again: "重新打开登录页",
} as const;

/** How the player would like to speak to her. */
export const greet = {
  title: "想直接跟我说话吗？",
  hold: "按住说话时，我才听得见。",
  microphone: "用麦克风",
  type: "先打字",
  try: "说声“你好”试试",
  talk: "按住说话",
  typeInstead: "先打字吧",
} as const;
