# 第三方组件

许可全文在旁边的文件夹里。把程序再发给别人时，请一起附上。

## 小可.app 里的程序和库

| 组件 | 版本 | 许可 | 用途 |
| --- | --- | --- | --- |
| Cua Driver（trycua） | 0.82.1 | MIT，另见它自己的第三方说明 | 动鼠标和键盘，原样附带 |
| sherpa-onnx（k2-fsa） | 2.0.4 | Apache-2.0 | 运行听写 |
| ONNX Runtime（Microsoft） | 1.28.2 | MIT，另见它自己的第三方说明 | 运行听写和判断有没有人在说话 |
| Silero VAD | 随程序附带 | MIT | 判断有没有人在说话 |

## 链接进小可，或者嵌在网页里

| 组件 | 版本 | 许可 | 用途 |
| --- | --- | --- | --- |
| Go 标准库和运行时 | 1.26.8 | BSD-3-Clause | 程序本身 |
| `github.com/ebitengine/purego` | v0.11.1 | Apache-2.0 | 和 macOS、听写库说话 |
| `github.com/gorilla/websocket` | v1.5.3 | BSD-2-Clause | 网页和程序之间的连接 |
| `github.com/zalando/go-keyring` | v0.2.6 | MIT | 把 Key 存进系统钥匙串 |
| `github.com/godbus/dbus/v5` | v5.1.0 | BSD-2-Clause | Linux 钥匙串 |
| `github.com/danieljoos/wincred` | v1.2.2 | MIT | Windows 凭据管理器 |
| `al.essio.dev/pkg/shellescape` | v1.5.1 | MIT | macOS 钥匙串 |
| `golang.org/x/sys` | v0.26.0 | BSD-3-Clause | 系统调用 |
| `three` | 0.180.0 | MIT | 画面渲染 |
| `@pixiv/three-vrm` | 3.6.0 | MIT | 读取和驱动 VRM 模型 |
| `@pixiv/three-vrm-core` | 3.6.0 | MIT | three-vrm 的一部分 |
| `@pixiv/three-vrm-materials-hdr-emissive-multiplier` | 3.6.0 | MIT | three-vrm 的一部分 |
| `@pixiv/three-vrm-materials-mtoon` | 3.6.0 | MIT | three-vrm 的一部分 |
| `@pixiv/three-vrm-materials-v0compat` | 3.6.0 | MIT | three-vrm 的一部分 |
| `@pixiv/three-vrm-node-constraint` | 3.6.0 | MIT | three-vrm 的一部分 |
| `@pixiv/three-vrm-springbone` | 3.6.0 | MIT | three-vrm 的一部分 |
| `vite` | 8.3.8 | MIT | 网页里的一小段加载代码 |

`@pixiv` 开头的几个组件由 three-vrm 引入。

## 第一次启动时下载，不在压缩包里

| 内容 | 许可 | 来源 |
| --- | --- | --- |
| 听写模型 X-ASR zh-en（作者 GilgameshWind），由 sherpa-onnx 发布 | Apache-2.0 | [模型主页](https://huggingface.co/GilgameshWind/X-ASR-zh-en) |
| 形象《破茧》，作者阿潼 | 说明限制使用和再分发 | [原项目的固定版本](https://github.com/yiyangzhao23/reactive-avatar/blob/5d09ab1188026b0ac790302cb5515ef3599325f3/avatar-live/model.vrm) |

## 只在开发时用到

运行 `npm ci` 时才下载：Vite、TypeScript、Prettier、Playwright、`@types/three` 和它们的依赖。准确版本在源码的 `package-lock.json` 里。
