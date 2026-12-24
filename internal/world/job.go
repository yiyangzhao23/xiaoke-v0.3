// What the player said yes to: how it is shown on the page, and how it ends.

package world

import (
	"context"
	"errors"
	"sync"
	"time"

	"xiaoke/internal/act"
)

// job is what the player said yes to: this sentence, in this window, until
// the turn ends. It does not say that the sentence was understood.
type job struct {
	task   string
	window act.Window
	texts  []string // shown to the player in full
	guard  *act.Guard
	ctx    context.Context
	stop   context.CancelCauseFunc
	page   sync.Mutex // held while the page is told
	off    bool       // the page knows that her hand is off the mouse
	step   int
	made   int        // how often the move under way has been made
	last   *act.Point // the last click, as long as the field there has the keys
	typed  *act.Point // where she has typed
	ahead  *ahead     // the first move, checked while she warned
	after  *act.Shot  // the window as the last move left it
}

// ending is why a job ended, as the cause of its context.
type ending struct{ end act.End }

func (e ending) Error() string { return string(e.end) }

// ended says why nothing more is done. Text for the model, and whether the
// tools are over for this turn.
func ended(e act.End) string {
	switch e {
	case act.Moved:
		return "停了：对方动了鼠标。"
	case act.Typed:
		return "停了：对方按了键盘。"
	case act.Stopped:
		return "停了：对方叫停。"
	case act.Late:
		return "没有开始：对方的手一直没离开鼠标和键盘。"
	case act.Gone:
		return "停了：对方的窗口不在了、变了大小，或被别的窗口挡住。"
	case act.Blocked:
		return "停了：系统不让看或不让动这个窗口。"
	}
	return "停了：程序出了问题。"
}

// Halted is what the page says at once when the player has stopped her. It
// needs no model.
const Halted = "停下了。"

// show tells the page how far she is. A job uses its own show.
func (w *World) show(state string, step int, say string) {
	if w.Show != nil {
		w.Show(state, step, say)
	}
}

// end takes her hand off the mouse. Nothing goes on under this yes.
func (j *job) end(w *World) {
	j.stop(nil)
	say := ""
	if !errors.Is(context.Cause(j.ctx), context.Canceled) {
		say = Halted // it did not end by itself
	}
	j.show(w, "off", 0, say)
}

// show tells the page how far she is. Nothing follows "off": the hand may
// end the job at any moment, also while she is about to say that she begins.
func (j *job) show(w *World, state string, step int, say string) {
	j.page.Lock()
	defer j.page.Unlock()
	if j.off {
		return
	}
	j.off = state == "off"
	w.show(state, step, say)
}

// rest waits that long, and says if the job ended meanwhile.
func rest(ctx context.Context, d time.Duration) act.End {
	select {
	case <-time.After(d):
		if ctx.Err() == nil {
			return ""
		}
	case <-ctx.Done():
	}
	return act.Stopped
}

// trouble is the end that a failure of her hands stands for.
func trouble(err error) act.End {
	if errors.Is(err, act.ErrBlocked) {
		return act.Blocked
	}
	return act.Trouble
}
