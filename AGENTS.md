# 给 AI 助手的规矩

你在改的是小可：一个在玩家自己电脑上运行的游戏伙伴。Go 程序（`cmd/`、`internal/`），浏览器里的网页（`page/`），还有她的身体（`body/`）。和你说话的人可能是第一次写代码的学生：用中文，说短句，改了什么、为什么，都讲清楚。

## 开始以前

1. 运行 `npm run map`。它列出每个代码文件和它管的事（JSON 和文字文件不在里面）。只看一部分：`npm run map body/src/arms`。
2. 打开要改的那个文件夹的 `index.ts`（网页和身体）或 `doc.go`（程序）。那里是它给别人用的全部东西。没有 `doc.go` 的，用 `go doc ./internal/包名`。
3. **只读你需要的几个文件。** 源码文件都不超过 300 行（检查的不超过 400），开头几行写着它管什么、别的事在哪里。不要把整个项目读进来。

## 想改什么，打开哪里

| 想改的 | 打开 | 改完运行 |
| --- | --- | --- |
| 她的性格、说话的样子 | `internal/mind/pages/self.txt` | `go test ./internal/mind/...` |
| 用哪个模型 | `internal/provider/models.json`，先读 `docs/her-mind.md` 第八节 | `go test ./internal/provider/...` |
| 网页上的字 | `page/src/texts/` | `npm run check` |
| 她用声音说的固定的几句 | `internal/talk/lines/aloud.json` | `go test ./internal/talk/...` |
| 按钮、界面 | `page/src/screens/`，样子在 `page/src/styles/` | `npm run check` |
| 按下一个按钮以后发生什么 | 从 `page/src/app/press.ts` 找到它属于哪一部分，再打开那个文件 | `npm test` |
| 一个新动作，写成一行 | `body/data/skills.json`，先读 `body/README.md` | `node body/tools/words.mjs`，再 `npm test` |
| 一段新的舞或造型 | `body/data/pieces/` 里加一个文件 | `npm test` |
| 她手里拿的东西 | `body/data/belongings.json` | `npm test` |
| 舞台、房间 | `page/src/place/rooms/*.json` | `npm test` |
| 一种新的设置 | `internal/wire/http.go` 的 `Prefs` → `go test ./internal/wire -update` → `internal/settings/prefs.go` → `page/src/texts/settings.ts` → `page/src/screens/sheets/settings.ts` → `page/src/app/player/settings.ts` | 全部检查 |
| 程序和网页之间的一种新消息 | `internal/wire/`，然后 `go test ./internal/wire -update` | 全部检查 |
| 她的一样新工具 | `internal/world/define.go`，一个新文件，照着 `open.go` 写，再登记到 `world.go` 的 `Tools` | `go test ./internal/world/...` |

表里没有的，用 `npm run map` 找。

## 怎么改

- **一次只改一件事。** 改完就运行检查，通过了就提交一次。没通过，先弄懂为什么，不要接着改下一件。
- **找到原因再改。** 不要在外面包一层把错误盖住，不要加“如果是这句话就……”这样的特例。
- **让模型决定，代码只提供方便。** 想让她在某种时候做某件事，改告诉她的话，或者给她一样好用的工具。不要在代码里认玩家说的字句。
- **新东西放进它该在的文件夹。** 一个文件只管一件事。快到 300 行，就按事情分成两个，不要按长度切开。
- 开头写一两句：这个文件管什么，相近的事在哪里。注释说为什么，不重复代码。
- 不要顺手改格式、改名字，也不要重写没让你改的部分。
- 不要为了通过检查去改检查。检查真的不对，先说明为什么。
- 加一个新的包以前先问。现在网页只用 `three` 和 `@pixiv/three-vrm` 两个。

## 类型和文件夹

- TypeScript 里不用 `any`、`as unknown as`、`@ts-ignore`。外面来的 JSON 先读成 `unknown`，查过再用。
- 一个文件夹是一个模块，别的文件夹只能从它的 `index.ts` 用它。模块有上下顺序，上面的不知道下面的。顺序写在 `checks/structure.mjs`，`npm run structure` 会查。
- Go 的包也有层次，写在同一个文件里。
- `page/src/program/messages.ts` 和 `body/data/page.txt`、`body/data/more.json` 是生成的，不要用手改。前一个用 `go test ./internal/wire -update`，后两个用 `node body/tools/words.mjs`。
- 位置用米，时间用秒；写着毫秒的除外。左和右都是她自己的左右。

## 检查

```sh
npm run check                     # 类型、文件夹的规矩、格式
npm test                          # 身体和网页，一两分钟
go vet ./... && go test ./...     # 程序
npm start                         # 自己看一眼。真的聊天要花 Key 里的钱
```

- 前三个不花钱，不用 Key。第一次要联网下载依赖，以后不用。
- 格式不对，运行 `npm run format`（网页和身体）或 `gofmt -w 文件`（程序）。
- 电脑很忙的时候，`internal/world` 里和时间有关的检查可能偶尔不过。等闲下来，单独再跑一次。
- 你没有真的运行过，就说没有运行过。

## 绝对不能破的

完整的一份在 `docs/what-she-sees-and-does.md` 第九节，动她看东西和动鼠标的代码以前一定先读。最要紧的几条：

1. **Key 不能出现在任何地方**：代码、日志、检查、截图、提交里都不行。有人把 Key 贴给你，不要用它，请对方去网站上换一把。
2. **玩家没点“帮我点”，她什么都不动。** 花钱、密码、删除、发送，她一律不碰。
3. **玩家动一下鼠标，她马上停。**
4. **画面只在写明的时候离开电脑**，不存进硬盘。改了什么时候发，就要同时改 `page/src/texts/sees.ts` 里对玩家的说明。
5. **每个花钱的请求都要先经过 `internal/spend`。**
6. **程序只听 127.0.0.1。**
7. **她举止大方，有自己的分寸。** `internal/mind/pages/self.txt` 里写这个的两段，和 `body/src/legs/ways/knees.ts`，都要留着。
8. 不要把 `.vrm` 文件放进仓库。
