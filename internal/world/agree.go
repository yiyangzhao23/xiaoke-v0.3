// The question to the player, and the warning after the yes. Nothing moves before.

package world

import (
	"context"
	"errors"
	"time"

	"xiaoke/internal/act"
	"xiaoke/internal/tool"
)

const (
	warning     = time.Second     // between "我要动了" and the first move
	patience    = 2 * time.Second // before the page asks for the player's hand
	confirmTime = time.Minute
)

// agree shows the player what she wants to do, and waits for the click. After
// a yes the turn has a job; otherwise the result says why not.
func (w *World) agree(ctx context.Context, t *Turn, task string, texts []string, first Move) (tool.Result, bool) {
	no := func(text string, over bool) (tool.Result, bool) {
		if over {
			t.over = text
		}
		return tool.Result{Text: "一步没做：" + text, Over: over}, false
	}
	if t.job != nil { // the player needs the mouse to click
		t.job.end(w)
		t.job = nil
	}
	if w.Permit != nil && !w.Permit(ctx) {
		return no("系统还没允许小可动鼠标。", true)
	}
	shared, err := w.Picture(ctx, nil)
	if err != nil {
		return no("没拿到画面。", false)
	}
	win, shot, err := act.Find(ctx, w.Hands, w.Shared().Label, shared)
	switch {
	case errors.Is(err, act.ErrBlocked):
		return no("系统不让看这个窗口。", true)
	case err != nil:
		return no("找不到对方那个窗口。", false)
	}
	card := Card{Task: cut(task, 60), How: first.how(), Texts: texts, Picture: shot.JPEG}
	if first.At != "" {
		if p, why := t.place(first.At); why == "" {
			card.Aims, card.At = true, p.at
		}
	}
	// It ends with this function, not with the click: the page still looks at it
	// when it takes the card away.
	asking, cancel := context.WithTimeout(ctx, confirmTime)
	defer cancel()
	yes := w.clicksYes(func() bool { return w.Ask(asking, card) })
	if ctx.Err() != nil {
		return no("对方叫停。", true)
	}
	if !yes {
		return no("对方没有在页面上点同意。", true)
	}
	j := &job{task: task, window: win, texts: texts, guard: &act.Guard{Mouse: w.Mouse}}
	j.ctx, j.stop = context.WithCancelCause(ctx)
	context.AfterFunc(j.ctx, func() { j.end(w) })
	if e := w.warn(j, t, first); e != "" {
		return no(ended(e), true)
	}
	return tool.Result{}, true
}

// clicksYes tells the rest of the program that a request waits for the click.
func (w *World) clicksYes(ask func() bool) bool {
	if w.Waiting != nil {
		w.Waiting(true)
	}
	yes := ask()
	if w.Waiting != nil {
		w.Waiting(false)
	}
	return yes
}

// warn tells the player that she is about to move, waits for a quiet hand and
// looks at the target, all at once. Without an end the turn has the job, and
// she may move.
func (w *World) warn(j *job, t *Turn, first Move) act.End {
	j.show(w, "soon", 0, "")
	warned := time.Now()
	looked := make(chan struct{})
	go func() {
		defer close(looked)
		// Until now there was no window to ask the system about.
		t.list, _ = w.Hands.Things(j.ctx, j.window)
		j.ahead = w.lookAhead(j, t, first)
	}()
	quiet := make(chan act.End, 1)
	go func() { quiet <- j.guard.Quiet(j.ctx) }()
	var e act.End
	select {
	case e = <-quiet:
	case <-time.After(patience):
		j.show(w, "wait", 0, "")
		if e = <-quiet; e == "" {
			j.show(w, "soon", 0, "") // the first warning is long past
			warned = time.Now()
		}
	}
	if e != "" {
		j.end(w)
		<-looked
		return e
	}
	// From here until the turn ends, a hand on the mouse or the keys ends it
	// all, also while she thinks between two calls.
	go j.guard.Watch(j.ctx, func(e act.End) { j.stop(ending{e}) })
	<-looked
	t.job = j
	rest(j.ctx, warning-time.Since(warned))
	return ""
}
