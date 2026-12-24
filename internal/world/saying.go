// A move in words, for the player and for her, and what follows from its fields.

package world

import (
	"fmt"
	"strings"
	"time"
)

func (m Move) keys() []string {
	if len(m.Key) > 1 {
		return strings.Split(m.Key, "+")
	}
	return []string{m.Key}
}

func (m Move) times() int {
	most := mostTimes
	if m.moving() {
		most = mostMoving
	}
	return min(max(1, m.Times), most)
}

func (m Move) moving() bool { return m.Moving && m.Do == "click" }

func (m Move) long() time.Duration {
	return min(time.Duration(max(0, m.Ms))*time.Millisecond, longest)
}

// how is for the player, before the click.
func (m Move) how() string {
	switch m.Do {
	case "press":
		return "先按 " + m.Key + " 键。"
	case "scroll":
		return "先在圈出来的地方滚动。"
	case "drag":
		return "先从圈出来的地方开始拖。"
	case "hover":
		return "先把鼠标放到圈出来的地方。"
	case "wait":
		return "先等一下。"
	}
	return "先点圈出来的地方。"
}

func (m Move) words() string {
	if s := m.short(); m.times() > 1 && (m.Do == "press" || m.Do == "click") {
		return fmt.Sprintf("%s %d 次", s, m.times())
	} else {
		return s
	}
}

func (m Move) short() string {
	switch m.Do {
	case "press":
		return "按 " + m.Key
	case "type":
		return "打字"
	case "wait":
		return "等"
	case "drag":
		return "拖 " + m.At + " 到 " + m.To
	}
	return map[string]string{"click": "点 ", "double": "双击 ", "right": "右键点 ", "hover": "放到 ", "scroll": "滚动 "}[m.Do] + m.At
}
