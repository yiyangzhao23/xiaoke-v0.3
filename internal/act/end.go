// Why nothing more is done, and whether a window is still the one that was shown.

package act

import (
	"context"
	"errors"
	"math"
	"time"
)

const (
	still   = 500 * time.Millisecond // the hand has left the mouse and the keys
	lag     = 100 * time.Millisecond // until the system has counted her own keys
	handOff = time.Minute            // for the hand to leave the mouse
	poll    = 5 * time.Millisecond
	closely = 2 * time.Millisecond // around her move, which hides the hand's movement
	tremble = 3.0                  // a resting mouse may move this much
)

// End is why nothing more is done.
type End string

const (
	Moved   End = "mouse"   // the player moved the mouse
	Typed   End = "keys"    // the player pressed a key
	Stopped End = "stopped" // the player said or pressed so
	Gone    End = "gone"    // the window is gone, covered or out of reach
	Late    End = "late"
	Trouble End = "trouble"
	Blocked End = "blocked"
)

func ends(err error) End {
	if errors.Is(err, ErrBlocked) {
		return Blocked
	}
	return Trouble
}

func pause(ctx context.Context, d time.Duration) error {
	select {
	case <-time.After(d):
		return ctx.Err()
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Mine finds a window again as it was, and makes sure that every point of
// it given, 0 to 1, is inside it with nothing on top.
func Mine(ctx context.Context, h Hands, was Window, at ...Point) (Window, bool) {
	all, err := h.Windows(ctx)
	if err != nil {
		return Window{}, false
	}
	var w Window
	for _, o := range all {
		if o.ID == was.ID && o.PID == was.PID {
			w = o
		}
	}
	// A window of another size is not the one that was shown.
	if !w.Seen || math.Abs(w.W-was.W) > 2 || math.Abs(w.H-was.H) > 2 {
		return Window{}, false
	}
	for _, a := range at {
		p := Point{w.X + a.X*w.W, w.Y + a.Y*w.H}
		if !w.has(p) {
			return Window{}, false
		}
		for _, o := range all {
			if o.ID != w.ID && o.Seen && o.has(p) && (!o.Ordered || !w.Ordered || o.Front > w.Front) {
				return Window{}, false
			}
		}
	}
	return w, true
}
