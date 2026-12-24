// What was to be seen a moment ago, for a question about now.

package companion

import (
	"time"
)

// lead is how long before now a picture shows what happened just before.
const lead = 4 * time.Second

// Kept is how long pictures are kept.
const Kept = 2 * lead

// shot is a whole picture and its time.
type shot struct {
	at  time.Time
	pic []byte
}

// keep holds on to a picture for the next seconds.
func (w *Watcher) keep(pic []byte, now time.Time) {
	for len(w.shots) > 0 && now.Sub(w.shots[0].at) > Kept {
		w.shots = w.shots[1:]
	}
	w.shots = append(w.shots, shot{now, pic})
}

// Running is how long the picture has gone without coming to rest.
func (w *Watcher) Running(now time.Time) time.Duration {
	if w.since.IsZero() {
		return 0
	}
	from := w.since
	if w.landed.After(from) {
		from = w.landed
	}
	return now.Sub(from)
}

// Action is the picture from a few seconds before now: what was going on
// just before play stopped.
func (w *Watcher) Action(now time.Time) []byte {
	for i := len(w.shots) - 1; i >= 0; i-- {
		if now.Sub(w.shots[i].at) >= lead-200*time.Millisecond {
			return w.shots[i].pic
		}
	}
	return nil
}

// Earlier is the picture from about that long before now, and how old it
// is; nil if none was taken near that time. Only the last seconds are kept.
func (w *Watcher) Earlier(now time.Time, ago time.Duration) (pic []byte, old time.Duration) {
	off := 1500 * time.Millisecond
	for _, s := range w.shots {
		if d := (now.Sub(s.at) - ago).Abs(); d <= off {
			off, pic, old = d, s.pic, now.Sub(s.at)
		}
	}
	return pic, old
}

// Now is what a question about this moment goes with: the last picture worth
// a look that was not this one, and the counts as they stand.
func (w *Watcher) Now(now time.Time) (before []byte, f Facts) {
	if w.last == nil || w.asked == nil {
		return nil, Facts{}
	}
	before = w.before
	if differ(w.asked, w.last) < sameShare {
		before = w.older
	}
	f = w.facts
	f.Here = int(now.Sub(w.begun).Seconds())
	f.Fast = w.Running(now) >= Restless
	f.Ended = f.Ended && !f.Fast && now.Sub(w.told) < 2*lead
	return before, f
}
