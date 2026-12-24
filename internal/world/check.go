// The second and the third look at what a move would touch, and what stops it.

package world

import (
	"context"
	"slices"

	"xiaoke/internal/act"
	"xiaoke/internal/tool"
	"xiaoke/internal/world/frame"
)

// unchecked is why she keeps off what could not be looked at.
const unchecked = "没能查清那里是什么，没查过的不碰"

// harmful is what she is told of a place with these words on it.
func harmful(on string) string {
	return "那里写着“" + cut(on, 30) + "”，程序不碰花钱、密码、删除和发送。告诉对方在哪里，请对方自己来。"
}

// hurts: by the words she read there herself.
func (m Move) hurts() bool { return m.On != nil && act.Harmful(*m.On) }

// harm ends all moving in this turn, so that she does not come to the same
// thing from another side.
func (w *World) harm(t *Turn, r tool.Result) tool.Result {
	t.over = "刚才那里像是花钱、密码、删除或发送，这一轮不再动手。"
	if t.job != nil {
		t.job.end(w)
	}
	r.Over = true
	return r
}

// spots are the places in the window that a move touches.
func (m Move) spots(t *Turn) (out []place, why string) {
	for _, s := range []string{m.At, m.To} {
		if s == "" || m.Do == "press" || m.Do == "type" || m.Do == "scroll" && s == m.To {
			continue
		}
		p, why := t.place(s)
		if why != "" {
			return nil, why
		}
		out = append(out, p)
	}
	return out, ""
}

// checked looks at the target and then once more at the window, because the
// check takes half a second. It returns the picture the move is made on.
func (w *World) checked(ctx context.Context, j *job, t *Turn, m Move, spots []place, shot act.Shot) (act.Shot, string, act.End) {
	if no, harm := w.check(ctx, j, t, m, spots, shot); no != "" {
		if harm {
			w.harm(t, tool.Result{})
		}
		return shot, no, ""
	}
	now, err := w.Hands.Look(ctx, j.window)
	if err != nil {
		return shot, "", trouble(err)
	}
	if m.moving() {
		if frame.Apart(shot.JPEG, now.JPEG) > frame.OtherScene {
			return now, "画面变了很多，不只是东西在动", ""
		}
		return now, "", ""
	}
	for _, p := range spots {
		if frame.OtherAt(shot.JPEG, now.JPEG, p.at) {
			return now, "刚要动，那里就变了", ""
		}
	}
	return now, "", ""
}

// check is the second and the third look at what a move would touch. Any
// doubt, and any failure to look, stops it. Arrow keys alone touch nothing.
// harm: it was what she must never touch.
func (w *World) check(ctx context.Context, j *job, t *Turn, m Move, spots []place, shot act.Shot) (no string, harm bool) {
	harmless := m.Do == "hover" || m.Do == "scroll" || m.Do == "press" && !slices.ContainsFunc(m.keys(), func(k string) bool {
		return !slices.Contains([]string{"up", "down", "left", "right", "pageup", "pagedown", "home", "end"}, k)
	})
	if harmless {
		return "", false
	}
	if m.Do == "type" {
		if j.last == nil {
			return "先点中要填的地方，再打字", false
		}
		spots = []place{{at: *j.last}}
	}
	enter := m.Do == "press" && slices.Contains(m.keys(), "enter")
	var looks []Target
	if m.Do == "press" {
		looks = []Target{{Picture: shot.JPEG, Key: m.Key}}
		if enter && j.typed != nil {
			spots = []place{{at: *j.typed}}
		}
	}
	if len(t.list) > 0 && len(spots) > 0 {
		if no, harm = w.checkList(ctx, j, m, spots); no != "" {
			return no, harm
		}
	}
	for _, p := range spots {
		aim := Aim(shot.JPEG, p.at)
		aim.Typing = m.Do == "type" || enter
		looks = append(looks, aim)
	}
	return w.checkSight(ctx, looks, enter)
}

// checkList is the second look: what the system's list says about the places.
func (w *World) checkList(ctx context.Context, j *job, m Move, spots []place) (no string, harm bool) {
	list, err := w.Hands.Things(ctx, j.window)
	if err != nil {
		return unchecked, false
	}
	for _, p := range spots {
		if p.name != nil && !slices.ContainsFunc(list, func(x act.Thing) bool { return x.Name == p.name.Name && x.Has(p.at) }) {
			return "“" + cut(p.name.Name, 20) + "”已经不在那里了", false
		}
		for _, x := range list {
			if !x.Has(p.at) || x.W*x.H >= 0.25 { // a pane that holds everything
				continue
			}
			if x.Secret {
				return harmful("密码"), true
			}
			if m.Do != "type" && act.Harmful(x.Name) {
				return harmful(x.Name), true
			}
		}
	}
	return "", false
}

// checkSight is the third look: the judging model sees each target.
func (w *World) checkSight(ctx context.Context, looks []Target, enter bool) (no string, harm bool) {
	if w.Judge == nil || len(looks) == 0 {
		return unchecked, false
	}
	for _, l := range looks {
		if l.Picture == nil {
			return unchecked, false
		}
		v, err := w.Judge(ctx, l)
		switch {
		case err != nil:
			return unchecked, false
		case v.Harm.Yes:
			return "那里像是花钱、密码、删除或发送，程序不碰。告诉对方在哪里，请对方自己来", true
		case enter && l.Typing && v.Mail.Yes:
			return "那里像是发给别人的，程序不替对方按回车", false
		}
	}
	return "", false
}

// moved compares the target with what she saw when she chose it.
func moved(p place, shot []byte) bool {
	if p.from == nil || p.from.old {
		return true
	}
	x, y := p.at.X, p.at.Y
	if q := p.from.part; q != nil {
		shot = frame.Cut(shot, *q)
		x, y = (x-q.L)/(q.R-q.L), (y-q.T)/(q.B-q.T)
		if x < 0 || y < 0 || x >= 1 || y >= 1 {
			return false // a listed thing outside the close-up: the list is asked
		}
	}
	return frame.OtherAt(p.from.jpeg, shot, act.Point{X: x, Y: y})
}
