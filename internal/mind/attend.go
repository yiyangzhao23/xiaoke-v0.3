// What a turn asks attention, and how long it waits for that.
// The questions are in attention.go.

package mind

import (
	"context"
	"slices"
	"time"

	"xiaoke/internal/provider"
)

// lateAfter: without an answer from attention by then, the seeing mind
// starts while a window is shared.
const lateAfter = 1200 * time.Millisecond

// attend asks attention, for no longer than it is worth waiting.
func (t *Turn) attend(words string, about ...Matter) (provider.Decision, error) {
	ctx, cancel := context.WithTimeout(t.ctx, lateAfter)
	defer cancel()
	begun := time.Now()
	type got struct {
		provider.Decision
		err error
	}
	ch := make(chan got, 1)
	known := ""
	if slices.Contains(about, Displeased) {
		known = justNow(t.in.Did)
	}
	go func() {
		d, err := t.m.Attention(ctx, known, words, about...)
		ch <- got{d, err}
	}()
	var g got
	select {
	case g = <-ch:
	case <-ctx.Done():
		g.err = ctx.Err()
	}
	for i, m := range about {
		s := Step{Kind: "attention", About: m, Model: g.Model, P: g.Answers[m].P, Yes: g.Answers[m].Yes, Err: g.err, Took: time.Since(begun)}
		if i == 0 {
			s.Cost = g.Cost
		}
		t.note(s)
	}
	return g.Decision, g.err
}

// is asks about one matter.
func (t *Turn) is(about Matter, words string) bool {
	d, err := t.attend(words, about)
	return err == nil && d.Answers[about].Yes
}

// turnsOn is what attention tells of the player's words.
func turnsOn(did string) []Matter {
	about := []Matter{Needs, Care, Named}
	if did != "" {
		about = append(about, Displeased)
	}
	return about
}

// justNow is what attention has to know to judge whether the player is content.
func justNow(did string) string {
	if did == "" {
		return ""
	}
	return "Just now the friend did this movement: " + did
}
