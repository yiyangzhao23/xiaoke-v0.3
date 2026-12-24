// A small model that runs in the browser and can answer without a key.
import type { MLCEngineInterface } from "@mlc-ai/web-llm";
import type { App } from "../app.ts";
import type { Sets } from "../tables.ts";
import { settings as texts } from "../../texts/index.ts";

const model = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
const system = `你是小可，一个住在网页里的3D虚拟伙伴。现在用浏览器里的本地小模型回答。
只能用文字，看不到摄像头或屏幕截图。用中文口语回复，一句话，30字以内，有性格、温暖、偶尔俏皮。
不要每句话都做动作，不要编造没有的事。`;

/** The local model. */
export type Local = Readonly<{
  ready(): boolean;
  reply(text: string): Promise<boolean>;
  offline(): void;
  cloud(): void;
  refresh(): void;
  sets: Sets<"local">;
}>;

/** Makes this part of the app. */
export function createLocal(app: App): Local {
  let engine: MLCEngineInterface | undefined;
  let loading: Promise<boolean> | undefined;
  let enabled = false;
  let asked = false;

  const ready = () => engine !== undefined;
  const mode = (): "cloud" | "local" | "offline" =>
    enabled ? "local" : app.view.settings.account ? "cloud" : "offline";

  async function load(): Promise<boolean> {
    if (engine) return true;
    loading ??= (async () => {
      try {
        const { CreateMLCEngine } = await import("@mlc-ai/web-llm");
        engine = await CreateMLCEngine(model, {
          initProgressCallback: ({ text }) => {
            if (text) app.change({ said: text });
          },
        });
        return true;
      } catch (e) {
        engine = undefined;
        app.change({ local: false, mode: "offline" });
        return false;
      }
    })();
    const got = await loading;
    if (!got) loading = undefined;
    return got;
  }

  function ask(): boolean {
    if (asked || enabled) return enabled;
    asked = true;
    if (!window.confirm(texts.local.ask)) return false;
    enabled = true;
    app.change({ local: true, mode: "local" });
    return true;
  }

  const on = () => {
    enabled = true;
    app.change({
      local: true,
      mode: app.view.settings.account ? "cloud" : "local",
    });
    void load();
  };
  const off = () => {
    enabled = false;
    app.change({
      local: false,
      mode: app.view.settings.account ? "cloud" : "offline",
    });
    void unload();
  };

  async function unload(): Promise<void> {
    if (!engine) return;
    try {
      await engine.unload();
    } catch {}
    engine = undefined;
  }

  function fallback(text: string): boolean {
    app.notices.settle();
    app.words.say(offlineReply(text));
    app.change({ mode: "offline" });
    return true;
  }

  async function reply(text: string): Promise<boolean> {
    if ("gpu" in navigator && (enabled || ask()) && (await load())) {
      try {
        const out = await engine?.chat.completions.create({
          messages: [
            { role: "system", content: system },
            { role: "user", content: `${scene()} ${text}`.trim() },
          ],
          temperature: 0.8,
          max_tokens: 120,
          stream: false,
        });
        const said = out?.choices?.[0]?.message?.content?.trim();
        if (said) {
          app.notices.settle();
          app.words.say(said);
          app.change({ mode: "local" });
          return true;
        }
      } catch {}
    }
    return fallback(text);
  }

  function offlineReply(text: string): string {
    const t = text.trim();
    const low = t.toLowerCase();
    const has = (...keys: string[]) => keys.some((k) => low.includes(k));
    if (has("你好", "嗨", "hello", "hi", "hey")) return "你好呀，我在。";
    if (has("拜拜", "再见", "bye", "goodbye")) return "好呀，下次再聊。";
    if (has("挥手", "wave")) return "好呀，你看——我在这里。";
    if (has("点头", "同意", "nod")) return "嗯，我同意。";
    if (has("摇头", "不同意", "shake")) return "唔，我不太同意。";
    if (has("谢谢", "thanks")) return "谢谢你。";
    if (has("你是谁", "who are you"))
      return "我是住在这个网页里的 3D 伙伴，小可。";
    if (has("名字", "name")) return "我叫小可。";
    if (has("笑话", "joke"))
      return "为什么程序员总分不清万圣节和圣诞节？因为 Oct 31 等于 Dec 25！";
    if (has("心情", "难过", "累", "烦", "sad", "tired"))
      return "不管怎样我都在这儿。现在是离线模板。";
    if (has("看到", "看什么", "屏幕", "screen", "look"))
      return scene() || "我现在看不到你。";
    return `我听到你说“${t.slice(0, 12)}”了。现在是离线模板。`;
  }

  function scene(): string {
    const bits: string[] = [];
    if (app.view.playing === "watching") bits.push("我看见你的游戏。");
    else if (app.view.playing) bits.push("你的游戏窗口还在，但我不看。");
    if (app.view.camera) bits.push("我看得见你。");
    return bits.join(" ");
  }

  return {
    ready,
    reply,
    offline: () => app.change({ mode: "offline" }),
    cloud: () => app.change({ mode: "cloud" }),
    refresh: () => app.change({ mode: mode() }),
    sets: {
      local: (what) => (what === "on" ? on() : off()),
    },
  };
}
