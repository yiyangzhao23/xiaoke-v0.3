// What the program counts about a picture, and how it is told to her.

package companion

import (
	"fmt"
)

// Facts is what the program itself knows about a new picture.
type Facts struct {
	Here int // seconds since the picture last changed as a whole
	Back int // times this same picture came back to rest within three minutes
	// Fast: the picture never came to rest; something is going on. Whatever
	// comes back in the middle of that says nothing about being stuck.
	Fast bool
	// Ended: fast play has just ended, by coming to rest or by a cut back to
	// a place seen before, such as the start of the level after a loss.
	Ended bool
	// Again counts how often a cut led back to this place, since the player
	// last left it behind.
	Again int
}

// Words puts the counted facts in her language, for a remark of her own.
func (f Facts) Words() string {
	s := fmt.Sprintf("对方在这一处待了约 %d 秒。", f.Here)
	if f.Ended {
		s += "一段没停过的动作刚刚结束。"
	}
	if f.Fast {
		s += "画面一直在动，没有停过。"
	}
	if f.Again > 0 {
		s += fmt.Sprintf("画面突然切换后又回到同一个地方，这是第 %d 次，多半是又重来了，也可能只是关了个窗口。", f.Again)
	} else if f.Back > 0 {
		s += fmt.Sprintf("三分钟内同一个画面又出现了 %d 次。", f.Back)
	}
	return s
}
