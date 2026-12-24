// What stands in the panel for the names that the program uses.
import type { Basis } from "../program/index.ts";

/** What a request was for. */
export const places: Readonly<Record<string, string>> = {
  ...{ talk: "聊天", play: "玩的时候", see: "看画面", attention: "判断" },
  ...{ hear: "听写", voice: "声音", compose: "写动作" },
};
/** Why a request or a step failed. */
export const failures: Readonly<Record<string, string>> = {
  ...{ canceled: "不要了，中途停下", timeout: "等太久", network: "网络断了" },
  ...{ budget: "到了花费上限", auth: "Key 不对", money: "余额或 Key 的上限" },
  ...{ rateLimit: "太频繁", server: "服务出错", response: "回答不完整" },
  ...{ request: "服务不收这个请求", model: "账号不能用这个模型" },
  ...{ stopped: "停下了", late: "超时", failed: "出错" },
};
/** How the cost of a request is known. */
export const bases: Readonly<Record<Basis, string>> = {
  told: "服务报的",
  counted: "按字数算的，服务不报",
  most: "估的：服务没说，按最多可能花的记",
};
