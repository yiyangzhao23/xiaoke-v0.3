// What is noted of a turn, for a person to follow.

package mind

import (
	"time"
	"unicode/utf8"

	"xiaoke/internal/provider"
)

// Step is one thing that happened in a turn.
type Step struct {
	Turn int
	At   time.Duration // since the turn began
	Took time.Duration
	// Kind is start, attention, late, chosen, dropped, looking, body, say, skipped,
	// call, result, answered, promised, beside, end or fold.
	Kind  string
	Who   string // a place or a tool
	Model string // the model that has the place, or that has answered
	About Matter
	Text  string
	P     float64 // how likely
	Yes   bool    // and whether that is enough
	Cost  float64
	Reply *provider.Reply
	Err   error
}

func (m *Mind) note(s Step) {
	if m.Note != nil {
		m.Note(s)
	}
}

func (t *Turn) note(s Step) {
	s.Turn, s.At = t.ID, time.Since(t.begun)
	t.m.note(s)
}

func short(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	return string([]rune(s)[:n]) + "…"
}
