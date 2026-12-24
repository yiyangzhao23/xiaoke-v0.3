// The moment of a move: the mouse or the keys are used, and the player's hand is
// watched all the while. How that reaches the system is in internal/act.

package world

import (
	"context"
	"time"

	"xiaoke/internal/act"
)

// dragTime is how long a drag takes, if she does not say.
const dragTime = 500 * time.Millisecond

// make does it once.
func (g *motion) make(win act.Window) (no string, end act.End) {
	ctx, j := g.j.ctx, g.j
	if len(g.spots) > 0 {
		var way []act.Point
		for _, p := range g.at {
			way = append(way, act.Point{X: win.X + p.X*win.W, Y: win.Y + p.Y*win.H})
		}
		j.guard.Going(way...)
	}
	j.made++ // also when it fails: part of it may have arrived
	making, stop := ctx, func() {}
	if g.m.long() > 0 {
		making, stop = g.w.untilHeld(ctx)
	}
	keys := g.m.Do == "press" || g.m.Do == "type" || g.m.With != ""
	if keys {
		j.guard.Typing(true)
	}
	err := g.w.reach(making, win, g.shot, g.m, g.at)
	if keys {
		j.guard.Typing(false)
	}
	spoke := making.Err() != nil && ctx.Err() == nil
	stop()
	if err != nil && spoke {
		return "对方开口了，按到一半就松开了", ""
	}
	if err != nil {
		return "", trouble(err)
	}
	if len(g.spots) > 0 && !j.guard.Landed(ctx) {
		return "", act.Moved
	}
	return "", ""
}

// reach calls what her hands have for this move.
func (w *World) reach(ctx context.Context, win act.Window, shot act.Shot, m Move, at []act.Point) error {
	how := act.Tap{Shift: m.With == "shift"}
	switch m.Do {
	case "click":
		if m.long() > 0 {
			return w.Hands.Drag(ctx, win, shot, at[0], at[0], m.long())
		}
	case "double":
		how.Count = 2
	case "right":
		how.Right = true
	case "hover":
		return w.Hands.Hover(ctx, win, at[0])
	case "drag":
		return w.Hands.Drag(ctx, win, shot, at[0], at[1], max(m.long(), dragTime))
	case "scroll":
		return w.Hands.Scroll(ctx, win, shot, at[0], m.To, m.times())
	case "type":
		return w.Hands.Type(ctx, win, m.Text)
	case "press":
		if k := m.keys(); len(k) > 1 || m.long() > 0 {
			return w.Hands.Hold(ctx, win, k, max(m.long(), 80*time.Millisecond))
		}
		return w.Hands.Press(ctx, win, m.Key)
	}
	return w.Hands.Tap(ctx, win, shot, at[0], how)
}
