// States that leave nothing else to do, so they take the whole window.
// “body”: she is still seen behind it.
/** Their names. */
export type BlockId = keyof typeof blocks;
/** Every one, with its button; without `act` there is none. */
export const blocks = {
  gone: {
    title: "小可已经停下了",
    say: "请再双击一次“小可”，她会在新窗口里回来。这个窗口可以关掉。",
    act: "我已经打开了，重新连接",
    body: true,
  },
  twice: {
    title: "小可在另一个窗口里",
    say: "她一次只能待在一个窗口。",
    act: "让她到这里来",
    body: false,
  },
  browser: {
    title: "请用 Chrome 或 Edge 打开",
    say: "这个浏览器不能把游戏窗口共享给小可。",
    act: "下载 Chrome",
    body: false,
  },
  graphics: {
    title: "小可画不出来",
    say: "在浏览器设置里搜“图形加速”，打开它，再重启浏览器，她就能出现。",
    act: "再试一次",
    body: false,
  },
  bye: {
    title: "小可休息了",
    say: "这个窗口可以关掉了。",
    act: "",
    body: true,
  },
} as const;
