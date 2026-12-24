// Who answers the player's words: the quick mind, or the seeing one.
// What attention is asked for that is in attend.go.

package mind

import (
	"context"
	"errors"
	"slices"
	"time"

	"xiaoke/internal/provider"
)

// way is who answers the player.
type way int

const (
	quickly   way = iota
	carefully     // the seeing mind, which can do more, without a picture
	seeing        // the seeing mind, with the window
)

func (t *Turn) answers(w way, base []message) error {
	t.chosen(w)
	switch w {
	case seeing:
		return t.see(base)
	case carefully:
		if t.aside != "" {
			// The quick mind may still be reading base.
			base = slices.Clone(base)
			last := &base[len(base)-1]
			last.parts = append(slices.Clone(last.parts), part{text: "\n（程序：" + t.aside + "）"})
		}
		return t.loop(t.strong(), base, nil)
	}
	return t.loop(t.quick(), base, nil)
}

// choose starts the quick mind and holds its words until attention has said
// whether the window is needed, or care. If so, they are dropped unheard.
func (t *Turn) choose(base []message) error {
	if known, w := t.hunch(); known {
		return t.answers(w, base)
	}
	type got struct {
		r   provider.Reply
		err error
	}
	g := &gate{to: t.emit}
	quick := t.quick()
	first := make(chan got, 1)
	go func() {
		// Dropped words are paid for all the same. Breaking off would only
		// hide what they cost, and count as the most it could have been.
		ctx, cancel := context.WithTimeout(context.WithoutCancel(t.ctx), 20*time.Second)
		defer cancel()
		defer context.AfterFunc(t.ctx, func() {
			if !g.gone() {
				cancel()
			}
		})()
		r, err := t.ask(ctx, quick, base, g.put)
		first <- got{r, err}
	}()
	w := t.needs()
	if t.ctx.Err() != nil {
		return t.ctx.Err()
	}
	if w != quickly {
		g.drop()
		t.note(Step{Kind: "dropped", Who: string(quick.Place), Text: g.text()})
		return t.answers(w, base)
	}
	t.chosen(w)
	g.release()
	select {
	case f := <-first:
		if next, ok := t.instead(quick, f.err); ok {
			return t.loop(next, base, nil)
		}
		if f.err != nil {
			return f.err
		}
		return t.loop(quick, base, &f.r)
	case <-t.ctx.Done():
		return t.ctx.Err()
	}
}

func (t *Turn) way(d provider.Decision) way {
	switch {
	case t.in.Shared && d.Answers[Needs].Yes:
		return seeing
	case d.Answers[Care].Yes:
		return carefully
	}
	return quickly
}

// needs is who has to answer. Without attention she rather looks.
func (t *Turn) needs() way {
	d, err := t.attend(t.in.Words, turnsOn(t.in.Did)...)
	if errors.Is(err, context.DeadlineExceeded) && t.ctx.Err() == nil {
		t.note(Step{Kind: "late", About: Needs})
	}
	t.unsure = err != nil
	if err != nil && t.in.Shared {
		return seeing
	}
	return t.learns(d, t.way(d))
}
