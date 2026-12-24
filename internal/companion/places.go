// The places that the player has been at, and how often a cut led back to one.

package companion

import (
	"time"
)

const (
	recent = 3 * time.Minute
	// A place that has not come up for this long is behind the player.
	movedOn = 8 * time.Minute
	// fadesIn is how long after a cut the picture still counts as what the cut led to.
	fadesIn = 2500 * time.Millisecond
)

// place is a picture that came to rest, and how often a cut led back to it.
type place struct {
	s     sketch
	seen  time.Time
	again int
}

// past is a picture that came to rest at that time.
type past struct {
	at time.Time
	s  sketch
}

// at finds a known place that looks like s.
func (w *Watcher) at(s *sketch, now time.Time) *place {
	keep := w.places[:0]
	for _, p := range w.places {
		if now.Sub(p.seen) < movedOn {
			keep = append(keep, p)
		}
	}
	w.places = keep
	var best *place
	least := againShare
	for i := range w.places {
		if d := differ(&w.places[i].s, s); d < least {
			best, least = &w.places[i], d
		}
	}
	return best
}

// arrive finds the known place that is seen now, or nil, and says whether a cut
// has just led back to it. One cut counts once.
func (w *Watcher) arrive(s *sketch, now time.Time) (here *place, back bool) {
	here = w.at(s, now)
	if here == nil {
		return nil, false
	}
	// A window or menu that closes is one cut; a game that starts over fades
	// out and in, so then the place may have been left only a moment ago.
	away := Restless
	if w.cuts >= 2 {
		away = fadesIn
	}
	// Games fade in, so a cut may be a moment ago.
	back = now.Sub(w.cutAt) < fadesIn && now.Sub(here.seen) >= away
	if back {
		here.again++
		w.landed = now
	}
	here.seen = now
	return here, back
}
