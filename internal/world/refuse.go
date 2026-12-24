// Moves that are never made, whatever the window looks like.
// What depends on the window is in check.go.

package world

import (
	"fmt"
	"slices"
	"strings"

	"xiaoke/internal/act"
)

// refuse says why a move cannot be made at all, whatever the window looks like.
func (w *World) refuse(t *Turn, m Move, before []Move) string {
	needsOn := slices.Contains([]string{"click", "double", "right", "drag", "press"}, m.Do)
	aims := slices.Contains([]string{"click", "double", "right", "hover", "drag", "scroll"}, m.Do)
	switch {
	case !slices.Contains(Does, m.Do):
		return "没有“" + cut(m.Do, 20) + "”这个动作。"
	case needsOn && m.On == nil:
		return "没写 on。要写那里的字，没有字就写空。"
	case (m.Do == "drag" || m.Ms > 0 && m.Do != "wait") && !w.Hands.Lets():
		return "这台电脑上还不能拖，也不能按住不放。这是程序的限制。"
	case m.With != "" && m.With != "shift":
		return "只能和 Shift 一起按。这是程序的限制。"
	}
	if aims {
		if _, why := t.place(m.At); why != "" {
			return why + "。"
		}
	}
	switch m.Do {
	case "drag":
		if _, why := t.place(m.To); why != "" {
			return why + "。"
		}
	case "scroll":
		if !slices.Contains([]string{"up", "down", "left", "right"}, m.To) {
			return "滚动要写 to：up 或 down。"
		}
	case "press":
		for _, k := range m.keys() {
			if !act.Key(k) {
				return "不能按 " + cut(m.Key, 20) + "。和 Cmd、Ctrl、Alt 一起按的都不行，这是程序的限制。"
			}
		}
		if len(m.keys()) > 1 && !w.Hands.Lets() {
			return "这台电脑上还不能几个键一起按。这是程序的限制。"
		}
		if slices.Contains(m.keys(), "enter") && slices.ContainsFunc(before, func(b Move) bool { return b.Do == "type" }) {
			return "打完字的回车要另外一次按，先看看填对了没有。"
		}
	case "type":
		switch {
		case m.Text == "" || len([]rune(m.Text)) > mostText:
			return fmt.Sprintf("要打的字得有 1 到 %d 个。", mostText)
		case strings.ContainsFunc(m.Text, func(r rune) bool { return r < ' ' || r == 0x7f }):
			return "要打的字里不能有回车和 Tab。"
		}
		clicked := slices.ContainsFunc(before, func(b Move) bool { return b.Do == "click" }) || t.job != nil && t.job.last != nil
		if !clicked {
			return "先点中要填的地方，再打字。"
		}
	}
	return ""
}
