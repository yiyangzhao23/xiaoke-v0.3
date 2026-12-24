// What she says on the page without a model, in the place of her words. None of
// it is spoken; what is spoken is in the program's aloud.json.

/** Single sentences of hers, by the moment they belong to. */
export const said = {
  hello: "你来啦。今天想聊会儿，还是找个游戏一起玩？",
  choose: "选你的游戏窗口，我就能看见了。",
  noLonger: "好，不看了。",
  hearsYou: "好，我听得见你了。",
  holdAgain: "听得见了。按住再说一次。",
  missed: "刚才麦克风断了一下，没听全。再说一次好吗？",
  tookAgain: "刚才麦克风里没有声音，我重新接上了。再说一次好吗？",
  tookOther: (name: string): string =>
    `刚才麦克风里没有声音，我改用“${name}”来听。再说一次好吗？`,
  uses: (name: string, chosen: boolean): string =>
    `${chosen ? "你" : "电脑"}选的那个麦克风没有声音，我改用“${name}”来听。`,
  nothingToMark: "还没说过话，没有可记的。",
  systemAsks: "系统会问你两次，都点允许就好。",
} as const;

/** What she offers to do next, on a button. */
export const offers = {
  tellMe: "直接告诉我",
  open: (address: string): string => `打开 ${address}`,
} as const;

/** What the player says by pressing the first of these. */
export const tellMe = "别给提示了，直接告诉我怎么做。";
