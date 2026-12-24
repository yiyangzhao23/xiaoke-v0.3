// The four tools as the model reads them: names, descriptions, parameters.
// Every character is read with every request, and internal/tool sets the limit.

package world

import (
	"encoding/json"
	"fmt"
	"strings"

	"xiaoke/internal/tool"
)

// params fills in the limits, which stand beside the code that keeps them.
func params(s string, limits ...any) json.RawMessage {
	return json.RawMessage(fmt.Sprintf(s, limits...))
}

// define gives the tools without what runs them.
func define() []tool.Tool {
	return []tool.Tool{{
		Name:   "look",
		About:  "看对方给你看的窗口。画面、系统列出的按钮和文字、程序数到的，一起回来。小字、细处看不清，就放大一块。摄像头开着时，也能这样看清对方。",
		Sees:   true,
		Window: true,
		Camera: true,
		Params: params(`{"type":"object","properties":{`+
			`"part":{"type":"string","description":"放大哪里：\"左,上,右,下\" 千分比，或清单里的 #编号。不写是整个窗口"},`+
			`"of":{"type":"string","enum":["window","camera"],"description":"看窗口还是看摄像头，不写是窗口"},`+
			`"ago":{"type":"integer","description":"窗口几秒以前，最多 %d"}}}`, mostAgo),
	}, {
		Name:   "computer",
		About:  "在对方的窗口里动鼠标和键盘。有把握的几步一次写完；画面不像预想的，程序就停下剩下的。做完给你新画面。这一轮先看过才能动。第一次要对方在页面上点了同意。付钱、密码、删除、发消息，程序会拦。",
		Sees:   true,
		Window: true,
		Params: params(`{"type":"object","properties":{`+
			`"task":{"type":"string","description":"整件事，一句问对方的话。每一轮第一次都要写，同一轮接着做才不写"},`+
			`"moves":{"type":"array","items":{"type":"object","properties":{`+
			`"do":{"type":"string","enum":["%s"]},`+
			`"at":{"type":"string","description":"\"x,y\" 千分比，或 #编号"},`+
			`"to":{"type":"string","description":"拖到哪；滚动写 up、down"},`+
			`"on":{"type":"string","description":"那里和紧挨着的字，照抄，没有写空。点、拖、按键都要写；按键写选中的是什么"},`+
			`"key":{"type":"string"},"text":{"type":"string"},"times":{"type":"integer"},"moving":{"type":"boolean","description":"目标会动，在它经过的地方连点"},`+
			`"ms":{"type":"integer","description":"按住或等多久"}},"required":["do"]}}},"required":["moves"]}`, strings.Join(Does, `","`)),
		More: map[string]string{
			"keys":  "key 写一个键：up down left right space enter tab escape backspace pageup pagedown home end f1 到 f12，或一个字母、数字、符号。和 Cmd、Ctrl、Alt 一起按的不行，请对方自己按，或从菜单里点。",
			"mouse": fmt.Sprintf("click 加 ms 是按住不放，加 times 是连点，加 \"with\":\"shift\" 是按着 Shift 点。目标会动就加 \"moving\":true，在它经过的地方点，一次最多 %d 下。hover 只把鼠标放上去，看弹出的说明。放大的图叫 B、C，图里的点写 \"B:x,y\"。", mostMoving),
			"type":  "先点中要填的地方，再 type。字要先让对方看到：写进 task，或就在第一次的 moves 里；换了字就再问一次。回车另外一次按。像是发给别人的，程序不按回车。",
			"limit": fmt.Sprintf("一次最多 %d 步，一轮最多 %d 次。每次要 3 到 6 秒，跟不上要反应快的地方。只在对方给你看的那个窗口里。", mostMoves, mostCalls),
		},
	}, {
		Name:  "notice",
		About: "替对方留意，等到了就叫醒你：画面上出现了什么事，或时间到了。一闪而过的会漏掉。先告诉对方你在等什么，再用它。",
		Params: params(`{"type":"object","properties":{`+
			`"for":{"type":"string","description":"等什么，写成看画面就能答的问题。只等时间就不写"},`+
			`"minutes":{"type":"number","description":"等多久，不写是 %.0f。看画面最多 %.0f，只等时间最多 %.0f"},`+
			`"again":{"type":"boolean","description":"每次出现都叫"},`+
			`"off":{"type":"boolean","description":"都不等了"}}}`, usualWait.Minutes(), longestLook.Minutes(), longestTime.Minutes()),
	}, {
		Name:  "open",
		About: "在对方的浏览器里打开一个网页。先说一声，再用它。对方没说出这个网址的话，要在页面上点了同意才开。那一页你看不见。",
		Params: json.RawMessage(`{"type":"object","properties":{` +
			`"url":{"type":"string","description":"https 开头的完整网址"}},"required":["url"]}`),
	}}
}
