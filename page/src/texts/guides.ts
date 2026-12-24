// Short walk-throughs behind “怎么打开”. BROWSER is the one in use. They say
// what to look for and quote no menu: names differ between versions.
/** Every one, by the notice that leads to it. */
export const guides = {
  micBlocked: {
    title: "让我听见你",
    steps: [
      "先看浏览器：在这个窗口的菜单里找到网站的权限，把麦克风改成允许。",
      "再看系统：在系统设置里找到管麦克风的那一页，打开 BROWSER。下面的按钮会带你过去。",
      "回到这里，再试一次。",
    ],
  },
  cameraRefused: {
    title: "让我看见你",
    steps: [
      "先看浏览器：在这个窗口的菜单里找到网站的权限，把摄像头改成允许。",
      "再看系统：在系统设置里找到管摄像头的那一页，打开 BROWSER。下面的按钮会带你过去。",
      "回到这里，再试一次。",
    ],
  },
  shareBlocked: {
    title: "让 BROWSER 共享窗口",
    steps: [
      "在系统设置里找到管录制屏幕的那一页。下面的按钮会带你过去。",
      "打开 BROWSER 旁边的开关。",
      "系统要你重启 BROWSER 的话，照做，再打开小可。",
    ],
  },
  actBlocked: {
    title: "让小可帮你点",
    steps: [
      "在系统设置里找到允许控制这台电脑的那一页，打开小可。下面的按钮会带你过去。",
      "在管录制屏幕的那一页，也打开小可，这样她才看得准位置。",
      "回到这里，再试一次。",
    ],
  },
} as const;
/** Their names, which are those of the notices. */
export type GuideId = keyof typeof guides;
/** A line of a guide, for the browser in use. */
export const forBrowser = (line: string, browser: string): string =>
  line.replaceAll("BROWSER", browser);
/** What stands under every guide. */
export const guideButtons = {
  open: "打开系统设置",
  done: "我弄好了",
} as const;
