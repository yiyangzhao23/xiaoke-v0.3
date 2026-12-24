// What attention makes of words while the player still speaks.

package mind

import (
	"context"
	"strings"
	"time"
	"unicode"

	"xiaoke/internal/provider"
)

// hunch is what attention made of words before they were complete.
type hunch struct {
	words string
	about []Matter
	done  chan struct{}
	got   provider.Decision
	err   error
}

// Early lets attention look at words while the player still speaks.
func (m *Mind) Early(ctx context.Context, words, did string) {
	h := &hunch{words: bare(words), about: turnsOn(did), done: make(chan struct{})}
	if h.words == "" {
		return
	}
	m.mu.Lock()
	m.early = h
	m.mu.Unlock()
	go func() {
		defer close(h.done)
		h.got, h.err = m.Attention(ctx, justNow(did), words, h.about...)
	}()
}

// bare is words without punctuation, which changes as more is recognised.
func bare(s string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsPunct(r) || unicode.IsSpace(r) || unicode.IsSymbol(r) {
			return -1
		}
		return r
	}, s)
}

// hunch is attention's answer from while the player was still speaking. A
// yes to the beginning holds for the whole; a no only for the same words.
func (t *Turn) hunch() (known bool, w way) {
	h := t.early
	if h == nil || !strings.HasPrefix(bare(t.in.Words), h.words) {
		return false, quickly
	}
	same := h.words == bare(t.in.Words)
	select {
	case <-h.done:
	default:
		if !same {
			return false, quickly
		}
		select { // it is on its way already
		case <-h.done:
		case <-time.After(lateAfter):
			return false, quickly
		case <-t.ctx.Done():
			return false, quickly
		}
	}
	if h.err != nil {
		return false, quickly
	}
	for _, m := range h.about {
		t.note(Step{Kind: "attention", About: m, Model: h.got.Model, Text: "early", P: h.got.Answers[m].P, Yes: h.got.Answers[m].Yes})
	}
	w = t.way(h.got)
	if w == quickly && !same {
		return false, w
	}
	return true, t.learns(h.got, w)
}
