package journal

import (
	"strings"
	"sync"
	"time"

	"xiaoke/internal/mind"
	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

// Panel is what the developer's panel shows (page/src/panel): small events,
// kept in memory only. It never holds a key, a picture, a sound, or anybody's
// words. A new kind of event is one more field of wire.Event and one more call
// of add.
type Panel struct {
	Books  func() wire.Spent // the same that the limits go by
	mu     sync.Mutex
	last   int
	events []wire.Event
}

const watched = 2000 // events kept, for a page that lost its line for a while

func (p *Panel) add(e wire.Event) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.last++
	e.N, e.At = p.last, time.Now().UnixMilli()
	if p.events = append(p.events, e); len(p.events) > watched {
		p.events = append([]wire.Event(nil), p.events[len(p.events)-watched/2:]...)
	}
}

// After are the events since number n, and the number of the newest.
func (p *Panel) After(n int) ([]wire.Event, int) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if n > p.last { // the program has begun anew
		n = 0
	}
	out := []wire.Event{} // the page wants a list, also an empty one
	for _, e := range p.events {
		if e.N > n {
			out = append(out, e)
		}
	}
	return out, p.last
}

// Request takes a paid request once its amount is in the books.
func (p *Panel) Request(r provider.Request) {
	p.add(wire.Event{Request: &wire.Request{Request: r.Number, Place: string(r.Place), Model: r.Model, Began: r.Began.UnixMilli(),
		Took: r.Took.Milliseconds(), In: r.In, Cached: r.Cached, Out: r.Out, Cost: r.Cost, Basis: wire.Basis(r.Basis), Failed: string(r.Failed)}})
}

// Write takes the lines that the program logs.
func (p *Panel) Write(line []byte) (int, error) {
	p.add(wire.Event{Log: &wire.LogEntry{Text: strings.TrimSpace(string(line))}})
	return len(line), nil
}

// Step takes a step of her thinking, without what was said or read.
func (p *Panel) Step(s mind.Step) {
	if p == nil {
		return
	}
	x := wire.Step{Step: s.Kind, Thought: s.Turn, Who: s.Who, Model: s.Model, Took: s.Took.Milliseconds()}
	if s.Kind == "chosen" {
		x.Why = s.Text // ours, not the player's
	}
	if s.About != "" {
		x.About, x.P, x.Yes = s.About, s.P, s.Yes
	}
	if s.Reply != nil {
		x.Request, x.Host = s.Reply.Request, s.Reply.Host
	}
	if s.Err != nil {
		x.Failed = Why(s.Err)
	}
	p.add(wire.Event{Step: &x})
}
