# 小可

小可是一个住在你自己电脑上的游戏伙伴。她听你说话，用声音和全身的动作回答你；你把游戏窗口给她看，她就陪你玩；你点了同意，她还能替你动鼠标。

这个文件夹是她的全部源码。

| 想做什么 | 看哪里 |
| --- | --- |
| 让她跑起来 | 就在下面 |
| 断网时她能做什么 | [离线模式](#离线模式新) |
| 弄清楚她里面有什么，每一样是怎么做的 | [docs/guide.md](docs/guide.md) |
| 你说一句话以后，一步一步发生了什么 | [docs/how-it-works.md](docs/how-it-works.md) |
| 哪个模型做什么，花费怎么管，怎么换模型、改性格 | [docs/her-mind.md](docs/her-mind.md) |
| 画面什么时候离开电脑，动鼠标有哪些规矩 | [docs/what-she-sees-and-does.md](docs/what-she-sees-and-does.md) |
| 她的动作怎么写，怎么加新的 | [body/README.md](body/README.md) |
| 让 AI 帮你改代码 | [AGENTS.md](AGENTS.md)，写给 AI 看的规矩，先让它读 |

## 一、跑起来

**要先装好：** [Go](https://go.dev/dl/) 1.26 或更新，[Node.js](https://nodejs.org/) 22.18 或更新，Chrome 或 Edge。

打开终端，进到这个文件夹：

```sh
npm ci               # 装网页要用的包。只要做一次
npm run libraries    # 下载听写和动鼠标要用的程序，约 40 MB。只要做一次，只在 Mac 上有用
npm start            # 构建，然后启动
```

浏览器会自己打开她的窗口。第一次她要再下载 212 MB（她的样子和听写模型），断了可以接着下。下好以后，贴上 OpenRouter 的 Key，就能聊了。

- 退出：在终端按 `Ctrl+C`，或者点她窗口右上角的“退出”。
- 终端里打印的地址只能用一次。退出以后要重新运行 `npm start`。
- 只改了 Go，网页也已经构建过一次，就可以跳过网页：`go build -o bin/xiaoke ./cmd/xiaoke && ./bin/xiaoke`。

**下载慢或者下不来：** Go 的包可以换一个地址，`go env -w GOPROXY=https://goproxy.cn,direct`；npm 的包也可以，`npm config set registry https://registry.npmmirror.com`。GitHub 上的文件要走代理的话，先 `export HTTPS_PROXY=你的代理地址`。

**先保存一份干净的：** 动手改以前，在这个文件夹里运行 `git init && git add -A && git commit -m "开始"`。以后改坏了，随时能退回来。

## 离线模式（新）

2026-12-25 更新。

没有 Key、云端请求失败或断网时，小可会先询问是否启用浏览器内的本地模型（WebLLM，`Qwen2.5-0.5B-Instruct`）。第一次启用需要联网下载模型，之后可以离线使用；需要浏览器支持 WebGPU。若模型未加载、加载失败或浏览器不支持，则退回离线模板。

**可以做什么**

- **本地模型**：文字聊天、简单问答、寒暄、讲笑话等；只使用当前文字和简短场景状态（是否共享游戏窗口、摄像头是否打开），不发送截图或摄像头画面。
- **离线模板**：不需要模型和网络，可回应你好、再见、笑话、心情、名字、你在看什么、屏幕/摄像头状态等；其他输入给一句通用离线回复。
- 窗口顶部会显示当前模式：`云端 / 本地 / 离线`。

**不能做什么**

- 不能理解屏幕截图或摄像头画面内容。
- 不能调用鼠标/键盘、打开网页，也不能学习新动作。
- 不能使用云端判断模型、语音朗读（TTS）；本地模型和离线模板的回复只显示文字。
- 语音输入需要本机听写模型已安装；离线回复本身不会出声。

**怎么开关**

打开“设置 → 本地模型”，选择“开 / 关”。首次开启会下载模型并显示进度。

本地模型和离线模板在浏览器内处理文字，不会把摄像头、屏幕或文字上传到云端。

## 二、文件夹

```
cmd/xiaoke/     程序从这里启动
internal/       程序的各个部分（Go）：对话、她怎么想、听写、动鼠标、花费、Key……
page/           网页（TypeScript）：界面、麦克风、播放声音、共享窗口、舞台和房间
body/           她的身体（TypeScript）：读一行字，变成全身的动作
checks/         在真的浏览器里走一遍的检查，不花钱
docs/           说明
tools/          下载别人的程序用的小工具
third_party/    别人的程序的许可
```

每个文件都不长，开头几行写着它管什么、不管什么。

## 三、改完以后

```sh
npm run check        # 类型、文件夹之间的规矩、格式。格式不对就 npm run format
npm test             # 身体和网页，一两分钟
go vet ./... && go test ./...
```

这些都不花钱，也不需要 Key。想在真的浏览器里走一遍，看 `checks/page.mjs` 开头。

## 四、保护好你的 Key

- Key 只在她的窗口里贴。**不要写进代码、文件、截图或录屏，也不要发给 AI 助手。**
- 她把 Key 存在 Mac 的钥匙串里，网页读不回来，日志里也没有。钥匙串不收，就只这一次有效。
- 每小时最多花多少，在“设置 → 花费”里改，一开始是 1 美元。
- **断网或云端失败时**，她可以在浏览器里用一个小模型先答一句。第一次会下载模型，之后可以离线用。这个开关在“设置 → 本地模型”。

## 五、别的系统

代码在 Windows 和 Linux 上也能编译，但只有 Mac 是认真准备的。别的系统要自己把两样东西放进 `bin/libraries/`：[sherpa-onnx 2.0.4](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v2.0.4) 的 `shared-no-tts-lib` 包里 `lib` 文件夹中的库，和 [Cua Driver 0.82.1](https://github.com/trycua/cua/releases/tag/cua-driver-rs-v0.82.1) 的 `cua-driver`（Windows 上叫 `cua-driver.exe`）。没有前一样她听不见，只能打字；没有后一样她不能动鼠标。

## 六、许可

她的形象《破茧》，作者阿潼。模型文件的说明限制了使用和再分发，所以这里没有它，第一次启动时从原来的项目下载。**不要把 `.vrm` 文件放进这个文件夹再传给别人。**

听写用的程序，许可在 `third_party/`；听写模型的在 `internal/recognizer/licences/`。npm 包和 Go 包的许可在各自的包里。
