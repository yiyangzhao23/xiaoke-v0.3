package talk

import (
	"slices"
	"time"

	"xiaoke/internal/tool"
)

// What she wanted to say is stale after this long.
const urgeLasts = 3 * time.Second

// waiting is what she wants to say or to hear of, and what has no turn yet. The
// page opens one when the moment is good: see speakup.go.
type waiting struct {
	line   string // one of her fixed lines
	lineAt time.Time
	news   []tool.Event // what she waited for, or what has happened to her
	asked  time.Time    // when the page was last asked for a turn
}

func (w *waiting) says(line string) { w.line, w.lineAt = line, time.Now() }

// takeLine gives the fixed line, or "" if there is none or its moment has passed.
func (w *waiting) takeLine() string {
	if time.Since(w.lineAt) > urgeLasts {
		return ""
	}
	line := w.line
	w.line = ""
	return line
}

func (w *waiting) add(e tool.Event) { w.news = append(w.news, e) }

// drop forgets the news that come from there.
func (w *waiting) drop(from string) {
	w.news = slices.DeleteFunc(w.news, func(e tool.Event) bool { return e.From == from })
}

// take gives the oldest of the news; there must be one.
func (w *waiting) take() tool.Event {
	e := w.news[0]
	w.news = w.news[1:]
	return e
}

func (w *waiting) takeAll() []tool.Event {
	all := w.news
	w.news = nil
	return all
}
