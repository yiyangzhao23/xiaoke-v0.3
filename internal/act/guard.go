// Noticing the player's hand on the mouse or the keys.

package act

import (
	"context"
	"math"
	"sync"
	"time"
)

// Guard knows where she left the pointer, and tells when it is somewhere
// else: then the player's hand is on the mouse. A key that she did not press
// is the player's too, if Mouse is also a Keyboard.
type Guard struct {
	Mouse Mouse

	mu   sync.Mutex
	rest Point   // where the pointer should be
	way  []Point // where her own move is taking it, from rest on

	since  time.Time // keys before this do not count
	typing bool      // she is pressing keys herself
}

// Typing says that she begins or ends to press keys herself. The system does
// not tell hers from the player's, so in between nobody's count.
func (g *Guard) Typing(on bool) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.typing = on; !on {
		g.since = time.Now().Add(lag)
	}
}

// key says whether the player has pressed one.
func (g *Guard) key() bool {
	k, ok := g.Mouse.(Keyboard)
	if !ok {
		return false
	}
	at, ok := k.Typed()
	g.mu.Lock()
	defer g.mu.Unlock()
	return ok && !g.typing && at.After(g.since)
}

// Quiet waits until the pointer and the keys have rested for half a second.
func (g *Guard) Quiet(ctx context.Context) End {
	var at time.Time
	start := time.Now()
	for {
		p, err := g.Mouse.Where(ctx)
		if err != nil {
			if ctx.Err() != nil {
				return Stopped
			}
			return ends(err)
		}
		pressed := !at.IsZero() && g.key()
		g.mu.Lock()
		if at.IsZero() || far(p, g.rest) || pressed {
			g.rest, at = p, time.Now()
			g.since = at
		}
		g.mu.Unlock()
		if time.Since(at) >= still {
			return ""
		}
		if time.Since(start) > handOff {
			return Late
		}
		if pause(ctx, poll) != nil {
			return Stopped
		}
	}
}

// Watch calls stop once the pointer is where she did not put it, or can no
// longer be watched. It ends with ctx.
func (g *Guard) Watch(ctx context.Context, stop func(End)) {
	every := poll
	for pause(ctx, every) == nil {
		rest, way := g.expected()
		if every = poll; way != nil {
			every = closely
		}
		p, err := g.Mouse.Where(ctx)
		if ctx.Err() != nil {
			return
		}
		if err != nil {
			stop(Trouble)
			return
		}
		// Her own move may have begun or ended while we were asking.
		rest2, way2 := g.expected()
		if !hers(p, rest, way) && !hers(p, rest2, way2) {
			stop(Moved)
			return
		}
		if g.key() {
			stop(Typed)
			return
		}
	}
}

// Still is the last look before a move of hers, which would wipe out a
// movement of the hand made just now.
func (g *Guard) Still(ctx context.Context) End {
	p, err := g.Mouse.Where(ctx)
	if err != nil {
		return ends(err)
	}
	if rest, _ := g.expected(); far(p, rest) {
		return Moved
	}
	if g.key() {
		return Typed
	}
	return ""
}

// Going says where her next move takes the pointer.
func (g *Guard) Going(way ...Point) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.way = way
}

// Landed takes over where the pointer is after her move: at a point of the
// way, or back where it was.
func (g *Guard) Landed(ctx context.Context) bool {
	p, err := g.Mouse.Where(ctx)
	g.mu.Lock()
	defer g.mu.Unlock()
	if ctx.Err() != nil {
		return true // the reason is known already
	}
	ok := err == nil && !far(p, g.rest)
	for _, w := range g.way {
		ok = ok || err == nil && !far(p, w)
	}
	if ok {
		g.rest, g.way = p, nil
	}
	return ok
}

func (g *Guard) expected() (rest Point, way []Point) {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.rest, g.way
}

// hers: the pointer rests where it was, or is on the way of her move.
func hers(p, rest Point, way []Point) bool {
	if way == nil {
		return !far(p, rest)
	}
	from := rest
	for _, to := range way {
		if off(p, from, to) <= tremble {
			return true
		}
		from = to
	}
	return false
}

func far(a, b Point) bool { return math.Hypot(a.X-b.X, a.Y-b.Y) > tremble }

// off is how far p lies from the way between a and b.
func off(p, a, b Point) float64 {
	dx, dy := b.X-a.X, b.Y-a.Y
	k := 0.0
	if l := dx*dx + dy*dy; l > 0 {
		k = math.Max(0, math.Min(1, ((p.X-a.X)*dx+(p.Y-a.Y)*dy)/l))
	}
	return math.Hypot(p.X-a.X-k*dx, p.Y-a.Y-k*dy)
}
