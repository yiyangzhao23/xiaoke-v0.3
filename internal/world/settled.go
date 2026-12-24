// Waiting until a window has answered a move.

package world

import (
	"context"
	"time"

	"xiaoke/internal/act"
	"xiaoke/internal/world/frame"
)

const (
	settle = 700 * time.Millisecond // for the game to answer, at most
	calm   = 150 * time.Millisecond // without a change, after a plain one: it has answered
	aLook  = 250 * time.Millisecond // that long one picture may take
)

// settled is the window once it has answered a move: plainly another picture
// than before, and at rest. Whatever is less than that gets the whole time,
// because a button that only lights up is not yet the answer.
func (w *World) settled(ctx context.Context, win act.Window, before []byte) (act.Shot, act.End) {
	begun := time.Now()
	var last act.Shot
	var since time.Time
	for {
		wait := aLook / 5
		if left := settle - time.Since(begun); left < wait+aLook {
			wait = left
		}
		if e := rest(ctx, wait); e != "" {
			return last, e
		}
		at := time.Now()
		shot, err := w.Hands.Look(ctx, win)
		if err != nil {
			return shot, trouble(err)
		}
		if at.Sub(begun) >= settle {
			return shot, ""
		}
		if last.JPEG == nil || !frame.Same(last.JPEG, shot.JPEG) {
			since = at
		}
		if last = shot; at.Sub(since) >= calm && frame.Apart(before, shot.JPEG) > frame.OtherScene {
			return shot, ""
		}
	}
}
