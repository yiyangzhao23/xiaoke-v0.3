// One round: the model writes, her body practises, and what came of it goes back
// to the model.

package compose

import (
	"context"
	"time"

	"xiaoke/internal/book"
)

// work is one movement while it is made.
type work struct {
	*Composer
	d        book.Draft
	messages []any
	no       bool  // she does not do this
	trouble  error // why it ended early
}

// round says whether another one should follow. The first may go on with what
// was written and not yet practised.
func (w *work) round(ctx context.Context) (more bool) {
	begun, cost := time.Now(), 0.0
	if n := len(w.d.Rounds); n == 0 || w.d.Rounds[n-1].Came != "" {
		if !w.may(w.d) {
			return false
		}
		var ok bool
		if cost, ok = w.write(ctx, begun); !ok {
			return false
		}
	}
	r := &w.d.Rounds[len(w.d.Rounds)-1]
	s := Step{Round: w.d.Begun, Model: r.By, Wrote: r.Wrote, Cost: cost}
	a, bad := read(r.Wrote, w.d.Best != nil)
	s.Content = !a.No && a.OK && bad == ""
	if w.no = a.No; a.No || s.Content {
		s.Took = time.Since(begun)
		w.note(s)
		return false
	}
	came := bad
	if bad == "" {
		s.Tried, s.Err = w.Practise(ctx, a.Line, a.Program)
		if s.Err == nil && s.Tried.Failed == "" {
			w.d.Best = &book.Page{Name: a.Name, Also: a.Also, About: a.About, Version: book.Version{Line: s.Tried.Line, Program: a.Program, By: r.By}}
		}
		came = answerTo(s.Tried)
	}
	s.Took = time.Since(begun)
	w.note(s)
	if s.Err != nil {
		w.trouble = s.Err // it is still to be practised
		return false
	}
	r.Came = came
	w.messages = append(w.messages, say("user", came))
	w.keep(w.d)
	if bad == "" && s.Tried.Failed == "" && w.may(w.d) && w.Shown != nil {
		w.Shown(w.d.Best.Line)
	}
	return true
}

// write asks the model for a version, and keeps it before anything else: it is
// paid for.
func (w *work) write(ctx context.Context, begun time.Time) (cost float64, ok bool) {
	w.d.Begun++
	w.keep(w.d)
	r, err := w.Ask(ctx, w.messages)
	if err != nil {
		w.note(Step{Round: w.d.Begun, Model: r.Model, Cost: r.Cost, Took: time.Since(begun), Err: err})
		w.trouble = err
		return 0, false
	}
	w.d.Spent += r.Cost
	w.d.Rounds = append(w.d.Rounds, book.Round{By: r.Model, Wrote: r.Text})
	w.messages = append(w.messages, say("assistant", r.Text))
	w.keep(w.d)
	return r.Cost, true
}
