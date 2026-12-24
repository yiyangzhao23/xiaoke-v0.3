// One move, with everything that is looked at right before and after it.
// The checks themselves are in check.go.

package world

import (
	"slices"
	"time"

	"xiaoke/internal/act"
	"xiaoke/internal/tool"
	"xiaoke/internal/world/frame"
)

// raised is how long a window has to come to the front.
const raised = 120 * time.Millisecond

// motion is one move while it is made.
type motion struct {
	w     *World
	j     *job
	t     *Turn
	m     Move
	spots []place     // what it touches
	at    []act.Point // where the pointer goes, 0 to 1 of the window
	first act.Shot    // the window before the move
	shot  act.Shot    // the window that was checked last
}

// move makes one. no says why it was not made though the task goes on; end
// is set when the task is over. Only without both does changed count: the
// window has changed.
func (w *World) move(j *job, t *Turn, m Move, before []Move) (changed bool, no string, end act.End) {
	early := j.ahead
	j.ahead, j.after = nil, nil
	if _, err := w.free(j.ctx); err != nil {
		return false, "", act.Stopped
	}
	j.step++
	j.show(w, "step", j.step, m.words())
	if m.Do == "wait" {
		return true, "", rest(j.ctx, max(m.long(), 100*time.Millisecond))
	}
	g := &motion{w: w, j: j, t: t, m: m}
	if no, end = g.aim(before); no != "" || end != "" {
		return false, no, end
	}
	if no, end = g.check(early); no != "" || end != "" {
		return false, no, end
	}
	for i := range g.times() {
		if i > 0 {
			if no, end = g.again(); no != "" || end != "" {
				return false, no, end
			}
		}
		win, no, end := g.lastLook()
		if no != "" || end != "" {
			return false, no, end
		}
		if no, end = g.make(win); no != "" || end != "" {
			return false, no, end
		}
	}
	g.keepField()
	after, end := w.settled(j.ctx, j.window, g.first.JPEG)
	if end != "" {
		return false, "", end
	}
	j.after = &after
	return !frame.Same(g.first.JPEG, after.JPEG), "", ""
}

// aim brings the window to the front and finds the places of the move in it.
// They must look as in the picture that she chose them from.
func (g *motion) aim(before []Move) (no string, end act.End) {
	ctx := g.j.ctx
	if err := g.w.Hands.Front(ctx, g.j.window); err != nil {
		return "", act.Gone
	}
	if e := rest(ctx, raised); e != "" {
		return "", e
	}
	shot, err := g.w.Hands.Look(ctx, g.j.window)
	if err != nil {
		return "", trouble(err)
	}
	g.first, g.shot = shot, shot
	spots, why := g.m.spots(g.t)
	if why != "" {
		return why, ""
	}
	for _, p := range spots {
		// What she has just done there herself may have changed it.
		hers := slices.ContainsFunc(before, func(b Move) bool {
			q, why := g.t.place(b.At)
			return why == "" && b.At != "" && near(q.at, p.at)
		})
		if !hers && !g.m.moving() && moved(p, shot.JPEG) {
			return "要点的地方变了，和你看的那张图不一样", ""
		}
	}
	g.spots = spots
	for _, p := range spots {
		g.at = append(g.at, p.at)
	}
	if len(spots) == 0 {
		g.at = []act.Point{{X: 0.5, Y: 0.5}}
	}
	return "", ""
}

// check is the check of the target, or what it came to while she warned.
func (g *motion) check(early *ahead) (no string, end act.End) {
	if early.holds(g.m, g.spots, g.shot) {
		if early.harm {
			g.w.harm(g.t, tool.Result{})
		}
		return early.no, ""
	}
	return g.checked(g.shot)
}

func (g *motion) checked(shot act.Shot) (no string, end act.End) {
	g.shot, no, end = g.w.checked(g.j.ctx, g.j, g.t, g.m, g.spots, shot)
	return no, end
}

// times is how often the button or the key goes down.
func (g *motion) times() int {
	if g.m.long() == 0 && (g.m.Do == "click" || g.m.Do == "press") {
		return g.m.times()
	}
	return 1
}

// again looks once more before the same is repeated: the time before may have
// brought up something else in its place.
func (g *motion) again() (no string, end act.End) {
	ctx := g.j.ctx
	if e := rest(ctx, raised); e != "" {
		return "", e
	}
	now, err := g.w.Hands.Look(ctx, g.j.window)
	if err != nil {
		return "", trouble(err)
	}
	if g.m.moving() && frame.Apart(g.first.JPEG, now.JPEG) > frame.OtherScene {
		return "画面变了很多，不只是东西在动", ""
	}
	if g.m.moving() || !frame.Same(g.shot.JPEG, now.JPEG) {
		return g.checked(now)
	}
	g.shot = now
	return "", ""
}

// lastLook comes right before the move: still this window, nothing on top, no
// hand on the mouse, and the player not talking?
func (g *motion) lastLook() (win act.Window, no string, end act.End) {
	ctx := g.j.ctx
	for {
		win, ok := act.Mine(ctx, g.w.Hands, g.j.window, g.at...)
		if !ok {
			return win, "", act.Gone
		}
		if e := g.j.guard.Still(ctx); e != "" {
			return win, "", e
		}
		waited, err := g.w.free(ctx)
		if err != nil {
			return win, "", act.Stopped
		}
		if !waited {
			return win, "", ""
		}
		// The game went on while the player spoke.
		now, err := g.w.Hands.Look(ctx, g.j.window)
		if err != nil {
			return win, "", trouble(err)
		}
		for _, p := range g.spots {
			if !g.m.moving() && frame.OtherAt(g.shot.JPEG, now.JPEG, p.at) {
				return win, "对方说话的时候，那里变了", ""
			}
		}
		if no, end := g.checked(now); no != "" || end != "" {
			return win, no, end
		}
	}
}

// keepField remembers which field has the keys now, as far as she knows.
func (g *motion) keepField() {
	switch g.m.Do {
	case "click":
		g.j.last, g.j.typed = &g.at[0], nil
	case "type":
		g.j.typed = g.j.last
	case "press", "double", "right", "drag":
		g.j.last = nil // another field may have the keys now
	}
}
