// The moves of one call, one after the other, and what she is told of them.

package world

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"xiaoke/internal/act"
	"xiaoke/internal/tool"
)

// moves makes one after the other, for as long as each does something and
// the next target is still what she saw.
func (w *World) moves(j *job, t *Turn, all []Move) tool.Result {
	did, why, r := w.inTurn(j, t, all)
	if len(did) > 0 {
		r.Text = "做了：" + strings.Join(did, "；") + "。"
	}
	if why != "" {
		if len(did) == 0 {
			r.Text += "一步没做："
		} else {
			r.Text += "后面的没做："
		}
		r.Text += strings.TrimSuffix(why, "。") + "。"
	}
	if w.Trace != nil {
		w.Trace(map[string]any{"computer": len(did), "of": len(all), "over": r.Over})
	}
	if r.Over {
		return r
	}
	return w.showAfter(j, t, r)
}

// inTurn makes the moves. did is each that was made, in words; why is the
// reason that the rest was not, or "" if all were made.
func (w *World) inTurn(j *job, t *Turn, all []Move) (did []string, why string, r tool.Result) {
	for n, m := range all {
		if n == mostMoves {
			return did, fmt.Sprintf("一次最多 %d 步", mostMoves), r
		}
		if m.hurts() {
			return did, harmful(*m.On), w.harm(t, r)
		}
		if why = w.refuse(t, m, all[:n]); why != "" {
			return did, why, r
		}
		j.made = 0
		changed, no, end := w.move(j, t, m, all[:n])
		if (no != "" || end != "" || j.ctx.Err() != nil) && j.made > 0 {
			// Cut short, but not undone: she must not say that nothing happened.
			did = append(did, fmt.Sprintf("%d %s，只做了 %d 次", n+1, m.short(), j.made))
		}
		if end == "" && t.over == "" && j.ctx.Err() != nil {
			end = act.Stopped
		}
		if end != "" {
			var e ending
			if errors.As(context.Cause(j.ctx), &e) {
				end = e.end
			}
			t.over = ended(end)
			j.end(w)
			r.Over = true
			return did, t.over, r
		}
		if no != "" {
			r.Over = t.over != ""
			return did, no, r
		}
		did = append(did, fmt.Sprintf("%d %s", n+1, m.words()))
		if changed {
			continue
		}
		if n+1 == len(all) {
			did[len(did)-1] += "，画面没有变化"
		} else if m.Do != "wait" && m.Do != "hover" && m.Do != "type" {
			return did, "上一步以后画面没有变化", r
		}
	}
	return did, "", r
}

// showAfter gives her the window as it is now, with the system's list.
func (w *World) showAfter(j *job, t *Turn, r tool.Result) tool.Result {
	shot := j.after
	if shot == nil {
		s, err := w.Hands.Look(j.ctx, j.window)
		if err != nil {
			r.Text += "没拿到之后的画面。"
			return r
		}
		shot = &s
	}
	t.list, _ = w.Hands.Things(j.ctx, j.window)
	p := t.give(pic{jpeg: shot.JPEG})
	r.Text += "图 " + p.name + "：此刻的窗口。" + listed(t.list)
	r.Pictures = []tool.Picture{{What: "图 " + p.name, JPEG: p.jpeg, Fine: true}}
	return r
}
