// All that she is waiting for: how it ends, and how the page and she hear of it.

package world

import (
	"context"
	"slices"
	"sync"
	"time"

	"xiaoke/internal/tool"
)

// Wait is something she is waiting for, as the page shows it.
type Wait struct {
	ID    int       `json:"id"`
	For   string    `json:"for"` // "" is only the time
	Until time.Time `json:"until"`
}

type wait struct {
	Wait
	own   bool // she began it by herself, as she may at 话多
	again bool
	new   bool // no picture has been judged for it yet
	on    bool // it was so in the last picture
	told  time.Time
	timer *time.Timer
}

// waits are kept beyond the turn. World.mu guards them.
type waits struct {
	all  []*wait
	ids  int
	busy bool
	seen []byte // the last picture that was judged, and when
	at   time.Time
	next []byte // came while the one before was being judged
	stop context.CancelFunc
	// Held while the page is told, so that the newest list is the last one
	// it gets: it is the player's sign that pictures go out.
	telling sync.Mutex
}

// drop forgets one. Called with mu held.
func (w *World) drop(x *wait) bool {
	i := slices.Index(w.waits.all, x)
	if i < 0 {
		return false
	}
	x.timer.Stop()
	w.waits.all = slices.Delete(w.waits.all, i, i+1)
	if !slices.ContainsFunc(w.waits.all, func(o *wait) bool { return o.For != "" }) {
		// Nothing to look for: no further picture goes out, and one that is
		// on its way is called back.
		w.waits.next, w.waits.seen = nil, nil
		if w.waits.stop != nil {
			w.waits.stop()
		}
	}
	return true
}

// over is the end of its time.
func (w *World) over(x *wait) {
	w.mu.Lock()
	ok := w.drop(x)
	w.mu.Unlock()
	if !ok {
		return
	}
	w.showWaits()
	if x.For == "" {
		w.event(x, tool.Event{Text: "你定的时间到了。", Wake: true, Window: true})
	} else {
		w.event(x, tool.Event{Text: "“" + x.For + "”等到时间了，不再看了。"})
	}
}

// EndWait is the player's click on the page; 0 ends all.
func (w *World) EndWait(id int) { w.end(func(x *wait) bool { return id == 0 || x.ID == id }) }

// Unshared ends whatever needs the window, when the sharing ends.
func (w *World) Unshared() { w.end(func(x *wait) bool { return x.For != "" }) }

// EndOwn ends what she began by herself: the player has left 话多, and pictures
// go out only for what the player asked for.
func (w *World) EndOwn() { w.end(func(x *wait) bool { return x.own }) }

func (w *World) end(which func(*wait) bool) {
	w.mu.Lock()
	for _, x := range slices.Clone(w.waits.all) {
		if which(x) {
			w.drop(x)
		}
	}
	w.mu.Unlock()
	w.showWaits()
}

func (w *World) showWaits() {
	if w.Waits == nil {
		return
	}
	w.waits.telling.Lock()
	defer w.waits.telling.Unlock()
	w.mu.Lock()
	out := []Wait{}
	for _, x := range w.waits.all {
		out = append(out, x.Wait)
	}
	w.mu.Unlock()
	w.Waits(out)
}

func (w *World) event(x *wait, e tool.Event) {
	if e.From = "notice"; x.own {
		e.From = Own
	}
	if w.Event != nil {
		w.Event(e)
	}
}
