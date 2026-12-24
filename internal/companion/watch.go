// Looking at one picture after the other: is it new, and has it come to rest?

package companion

import (
	"time"
)

const (
	// sameShare is the share of its cells from which a picture is another one.
	sameShare = 0.012 // about 7 of 576 cells
	// Two pictures of one place: far apart in time but this alike.
	againShare = 0.02
	// A sudden change of this share of the cells is a cut, not play.
	cut = 0.4
	// From this share on it is another scene altogether.
	otherScene = 0.6
)

const (
	// A picture that is all black, this many times in a row, is no picture.
	darkFor = 3
	// Black but for a title bar or a browser's bars may be a game that is loading: wait longer.
	mostly    = 0.75
	mostlyFor = 10
)

// Restless is after how long a game that never holds still is looked at anyway.
const Restless = 8 * time.Second

// Seen is what one picture amounts to.
type Seen int

const (
	Same    Seen = iota // nothing new
	Moving              // changing, not at rest yet
	New                 // a new picture, worth the next step
	CantSee             // black or broken: not "nothing there"
)

// Watcher compares pictures, about one a second. It keeps coarse sketches
// of 32 by 18 cells and the last picture that was reported as new.
type Watcher struct {
	asked, last *sketch
	before      []byte // the last picture reported as new
	older       []byte // and the one before that
	facts       Facts  // what was counted then
	told        time.Time
	begun       time.Time
	moving      time.Time
	dark        int
	past        []past
	places      []place
	since       time.Time // the picture has not rested since then
	cutAt       time.Time
	cuts        int       // cuts in a row, one picture after the other
	landed      time.Time // the last cut that led to a known place
	shots       []shot
}

// Look takes the next picture. On New, before is the picture that was last
// reported as new, if there was one.
func (w *Watcher) Look(pic []byte, now time.Time) (seen Seen, facts Facts, before []byte) {
	s, blackShare, err := sketchOf(pic)
	if err != nil {
		blackShare = 1
	}
	if enough := w.darkens(blackShare); w.dark > 0 {
		// A black screen between two scenes is a cut.
		w.last, w.moving, w.cutAt = nil, time.Time{}, now
		if w.dark >= enough {
			return CantSee, Facts{}, nil
		}
		return Moving, Facts{}, nil
	}
	resting := w.follow(s, now)
	w.keep(pic, now)
	ran := time.Duration(0) // how long it did not rest until now
	if !w.since.IsZero() {
		ran = now.Sub(w.since)
	}
	if resting {
		w.since = time.Time{}
	} else if w.since.IsZero() {
		w.since = now
	}
	here, back := w.arrive(s, now)
	if back && ran >= 2*time.Second {
		return w.report(s, pic, now, resting, Facts{Ended: ran >= Restless, Again: here.again})
	}
	if w.asked != nil && differ(w.asked, s) < sameShare {
		w.moving = time.Time{}
		return Same, Facts{}, nil
	}
	if w.moving.IsZero() {
		w.moving = now
	}
	if !resting && now.Sub(w.moving) < Restless {
		return Moving, Facts{}, nil
	}
	facts = Facts{Fast: !resting, Ended: resting && ran >= Restless}
	if here != nil {
		facts.Again = here.again
	} else if resting {
		w.places = append(w.places, place{s: *s, seen: now})
	}
	return w.report(s, pic, now, resting, facts)
}

// darkens counts the black pictures in a row, and gives how many of this kind
// are enough to say that nothing can be seen.
func (w *Watcher) darkens(blackShare float64) (enough int) {
	switch {
	case blackShare > 0.99:
		w.dark++
	case blackShare >= mostly:
		w.dark++
		return mostlyFor
	default:
		w.dark = 0
	}
	return darkFor
}

// follow compares a picture with the one before it: resting if it is the same.
// A sudden change is a cut.
func (w *Watcher) follow(s *sketch, now time.Time) (resting bool) {
	change := 1.0
	if w.last != nil {
		change = differ(w.last, s)
	}
	resting = w.last != nil && change < sameShare
	if w.last != nil && change > cut {
		w.cutAt = now
		w.cuts++
	} else {
		w.cuts = 0
	}
	w.last = s
	return resting
}

// report makes this picture the last one that was new, and counts what is
// known about it.
func (w *Watcher) report(s *sketch, pic []byte, now time.Time, resting bool, facts Facts) (Seen, Facts, []byte) {
	if w.asked == nil || differ(w.asked, s) > otherScene {
		w.begun = now // another scene altogether
	}
	keep := w.past[:0]
	for _, p := range w.past {
		if now.Sub(p.at) < recent {
			keep = append(keep, p)
			if resting && differ(&p.s, s) < againShare {
				facts.Back++
			}
		}
	}
	w.past = keep
	if resting {
		w.past = append(w.past, past{now, *s})
	}
	facts.Here = int(now.Sub(w.begun).Seconds())
	before := w.before
	w.older, w.before, w.asked, w.moving = before, pic, s, time.Time{}
	w.facts, w.told = facts, now
	return New, facts, before
}

// Forget drops every picture, when she stops looking.
func (w *Watcher) Forget() { *w = Watcher{} }
