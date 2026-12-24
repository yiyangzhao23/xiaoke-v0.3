// The check of the first move while the player is still being warned.

package world

import (
	"time"

	"xiaoke/internal/act"
	"xiaoke/internal/world/frame"
)

// recent: so long a check of the target holds, if nothing changes.
const recent = 3 * time.Second

// ahead is the check of a move before its turn has come.
type ahead struct {
	shot act.Shot
	at   time.Time
	no   string
	harm bool
}

// lookAhead checks the first move while the player is being warned. Nothing
// follows from it before the move is made, and then only if all is as it was.
func (w *World) lookAhead(j *job, t *Turn, m Move) *ahead {
	if m.moving() || m.Do == "wait" {
		return nil
	}
	spots, why := m.spots(t)
	if why != "" {
		return nil
	}
	a := &ahead{at: time.Now()}
	var err error
	if a.shot, err = w.Hands.Look(j.ctx, j.window); err != nil {
		return nil
	}
	a.no, a.harm = w.check(j.ctx, j, t, m, spots, a.shot)
	return a
}

// holds: the check is recent, and what it saw is still there.
func (a *ahead) holds(m Move, spots []place, now act.Shot) bool {
	if a == nil || time.Since(a.at) > recent {
		return false
	}
	if m.Do == "press" { // it may touch anything
		return frame.Same(a.shot.JPEG, now.JPEG)
	}
	for _, p := range spots {
		if frame.OtherAt(a.shot.JPEG, now.JPEG, p.at) {
			return false
		}
	}
	return frame.Apart(a.shot.JPEG, now.JPEG) <= frame.OtherScene
}
