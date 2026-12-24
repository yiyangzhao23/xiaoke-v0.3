// A movement that the player names or wants to be better, and who works it out.
// The writing itself is in internal/compose.

package mind

import (
	"xiaoke/internal/provider"
)

// Wish is a movement that the player would like.
type Wish struct {
	Words string
	Again bool   // it is the one in In.Did, and it is to be better
	Talk  string // what was said before
}

// learns has a movement worked out while the quick mind answers with what it
// can do at once. If nobody does that, the seeing mind takes more care.
func (t *Turn) learns(d provider.Decision, w way) way {
	again := d.Answers[Displeased].Yes
	unknown := d.Answers[Named].Yes && (t.m.Knows == nil || !t.m.Knows(t.in.Words))
	if w == seeing || !again && !unknown {
		return w
	}
	t.m.mu.Lock()
	wish := Wish{Words: t.in.Words, Again: again, Talk: t.m.talk.lately(t.e)}
	t.m.mu.Unlock()
	if t.m.Learn != nil {
		taken, aside := t.m.Learn(wish)
		if taken {
			t.note(Step{Kind: "learns", Text: wish.Words})
			return w
		}
		t.aside = aside
	}
	if again {
		return w
	}
	return carefully
}
