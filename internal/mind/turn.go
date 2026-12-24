// One turn: its state, how it is stopped, and how its lines take effect.
// How it finds its answer is in answer.go.

package mind

import (
	"context"
	"slices"
	"strings"
	"sync"
	"time"
)

// Turn is one answer of hers, with everything she uses on the way.
type Turn struct {
	ID     int
	m      *Mind
	in     In
	ctx    context.Context
	cancel context.CancelCauseFunc
	begun  time.Time
	done   chan struct{}
	prev   *Turn // still under way when this one began
	beside bool  // prev goes on: it waits for the player's click, or
	hands  bool  // her hands are at work in it
	// decided is closed once it is clear whether prev goes on.
	decided chan struct{}
	news    []string
	early   *hunch
	aside   string // what she should know about a movement that nobody works out
	end     End

	e    *entry     // guarded by the mind's lock, as the others may read it
	one  sync.Mutex // one line at a time
	open bool       // a spoken line is being written

	unsure bool            // attention gave no answer
	poor   bool            // the seeing mind no longer fits under the limit
	looked bool            // she has said that she is looking
	ruled  bool            // the rules for pictures have been given
	calls  int             // tools used
	last   string          // the newest call, for a turn beside this one
	final  string          // why no further tool runs, or ""
	told   bool            // she knows that
	read   map[string]bool // what she has looked up
	did    []string        // what her tools did, for a mind that takes over
}

// End is how a turn ended.
type End struct {
	Silent bool // nothing was said
	Err    error
}

// Decided is closed as soon as it is clear whether what her hands were doing
// goes on beside these words, or has been ended by them.
func (t *Turn) Decided() <-chan struct{} { return t.decided }

// End is how it ended; it waits for that.
func (t *Turn) End() End {
	<-t.done
	return t.end
}

func (t *Turn) over() bool {
	select {
	case <-t.done:
		return true
	default:
		return false
	}
}

// Stop ends it now: no line takes effect any more, and its tools let go.
func (t *Turn) Stop() { t.cancel(ErrStop) }

// Keep says how many characters of her words the player has heard, or All.
// Only those stay in the conversation.
func (t *Turn) Keep(heard int) {
	t.m.mu.Lock()
	defer t.m.mu.Unlock()
	t.e.heard = heard
}

// Forget takes the turn out of the conversation: what the player said was
// only the beginning of what the next turn has whole.
func (t *Turn) Forget() {
	t.cancel(errMore)
	t.m.mu.Lock()
	defer t.m.mu.Unlock()
	t.m.talk.entries = slices.DeleteFunc(t.m.talk.entries, func(e *entry) bool { return e == t.e })
}

// emit lets one line take effect, unless the turn has been stopped.
func (t *Turn) emit(l Line) {
	t.one.Lock()
	defer t.one.Unlock()
	if t.ctx.Err() != nil {
		return
	}
	t.m.mu.Lock()
	t.e.add(l, t.open)
	last := ""
	if n := len(t.e.lines); n > 0 {
		last = t.e.lines[n-1].Say
	}
	t.m.mu.Unlock()
	switch {
	case l.Say != "":
		t.open = true
	case l.End:
		t.open = false
		t.note(Step{Kind: "say", Text: last})
	case l.More: // the record gets the whole
	case l.Body != "":
		t.note(Step{Kind: "body", Text: l.Body})
	case l.Looking:
		t.note(Step{Kind: "looking"})
	default:
		t.note(Step{Kind: "skipped", Text: l.Skipped})
		return
	}
	t.m.Out(t, l)
}

// spoken is what she has said in this turn.
func (t *Turn) spoken() string {
	t.m.mu.Lock()
	defer t.m.mu.Unlock()
	return t.e.words()
}

// shown is what she has said, and what her body did with it: "then I make one
// for you" is no empty promise beside {"do":"heart"}.
func (t *Turn) shown() string {
	t.m.mu.Lock()
	defer t.m.mu.Unlock()
	var out []string
	for _, l := range t.e.lines {
		if l.Body != "" {
			out = append(out, short(l.Body, 80))
		} else {
			out = append(out, l.Say)
		}
	}
	return strings.Join(out, "\n")
}

// looking lets the program bridge the seconds until she can say something.
func (t *Turn) looking() {
	if !t.looked && t.in.Words != "" && t.spoken() == "" {
		t.looked = true
		t.emit(Line{Looking: true})
	}
}
