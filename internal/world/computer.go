// The tool "computer": whether she may move at all now, and under which yes.
// The question to the player is in agree.go, the moves are in moves.go.

package world

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"time"

	"xiaoke/internal/tool"
)

// The most she may do.
const (
	mostMoves  = 8  // in one call
	mostCalls  = 15 // in one turn
	mostTimes  = 10 // the same click or key
	mostMoving = 5  // clicks on something that moves, before she looks again
	mostText   = 200
	longest    = 3 * time.Second // to hold or wait
)

// computer makes the moves, once the player has agreed.
func (w *World) computer(ctx context.Context, args json.RawMessage) tool.Result {
	var c Computer
	ignored := read(args, &c)
	t := turnOf(ctx)
	no := func(text string) tool.Result { return tool.Result{Text: "一步没做：" + text, Ignored: ignored} }
	switch s := w.Shared(); {
	case t == nil:
		return no("这会儿不能动。")
	case !s.On:
		return no(notShared)
	case w.Hands == nil:
		r := no("这里没有装能动鼠标的东西，这一次都动不了。你可以看着图告诉对方怎么做。")
		r.Over = true
		return r
	case t.over != "":
		r := no(t.over)
		r.Over = true
		return r
	case len(t.pics) == 0:
		// Whoever has seen nothing would invent the place.
		r := w.look(ctx, nil)
		r.Text = "一步没做：你这一轮还没看过。先看图，再写要做什么。" + r.Text
		return r
	case len(c.Moves) == 0:
		return no("没写要做什么。")
	case t.calls >= mostCalls:
		return no(fmt.Sprintf("这一轮已经动了 %d 次，到上限了。这是程序的限制。", mostCalls))
	}
	t.calls++
	first := c.Moves[0]
	if first.hurts() {
		return w.harm(t, no(harmful(*first.On)))
	}
	if why := w.refuse(t, first, nil); why != "" {
		return no(why)
	}
	var texts []string
	for _, m := range c.Moves {
		if m.Do == "type" {
			texts = append(texts, m.Text)
		}
	}
	if t.needsYes(c.Task, texts) {
		task := c.Task
		if task == "" && t.job != nil {
			task = t.job.task
		}
		if strings.TrimSpace(task) == "" {
			return no("第一次要写 task，对方看了才能同意。")
		}
		if r, ok := w.agree(ctx, t, task, texts, first); !ok {
			r.Ignored = ignored
			return r
		}
	}
	r := w.moves(t.job, t, c.Moves)
	r.Ignored = append(ignored, r.Ignored...)
	return r
}

// needsYes: the player has not agreed yet, or only to another task or to
// other words to be typed.
func (t *Turn) needsYes(task string, texts []string) bool {
	return t.job == nil || task != "" && task != t.job.task ||
		slices.ContainsFunc(texts, func(s string) bool { return !slices.Contains(t.job.texts, s) })
}
