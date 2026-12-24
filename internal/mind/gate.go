// Lines that wait until it is clear whether they are wanted.

package mind

import (
	"strings"
	"sync"
)

// gate holds lines until it is clear whether they are wanted.
type gate struct {
	mu            sync.Mutex
	to            func(Line)
	held          []Line
	open, dropped bool
}

func (g *gate) put(l Line) {
	g.mu.Lock()
	defer g.mu.Unlock()
	switch {
	case g.open:
		g.to(l)
	default:
		g.held = append(g.held, l)
	}
}

func (g *gate) release() {
	g.mu.Lock()
	defer g.mu.Unlock()
	for _, l := range g.held {
		g.to(l)
	}
	g.held, g.open = nil, true
}

func (g *gate) drop() {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.dropped = true
}

func (g *gate) gone() bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.dropped
}

func (g *gate) text() string {
	g.mu.Lock()
	defer g.mu.Unlock()
	var b strings.Builder
	for _, l := range g.held {
		b.WriteString(l.Say)
		b.WriteString(l.Body)
	}
	return b.String()
}
