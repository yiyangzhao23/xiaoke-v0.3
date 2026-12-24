// The conversation: what of it goes into a request, and what is old.
// Folding the old part is in fold.go.

package mind

import (
	"strings"
	"unicode/utf8"
)

// talk is the conversation. It is only added to, except when it is folded.
type talk struct {
	early   string // what was folded, in a few sentences
	entries []*entry
}

func (t *talk) tokens() int {
	n := utf8.RuneCountInString(t.early) * 7 / 10
	for _, e := range t.entries {
		n += e.tokens()
	}
	return n
}

// before is the conversation up to one entry, as messages.
func (t *talk) before(last *entry) []message {
	var out []message
	early := t.early
	for _, e := range t.entries {
		if e == last {
			break
		}
		said := e.player()
		if early != "" {
			said, early = strings.Replace(earlier, "%s", early, 1)+said, ""
		}
		out = append(out, message{role: "user", parts: []part{{text: said}}}, message{role: "assistant", parts: []part{{text: e.own()}}})
	}
	if early != "" {
		out = append(out, message{role: "user", parts: []part{{text: strings.Replace(earlier, "%s", early, 1)}}}, message{role: "assistant", parts: []part{{text: "{}"}}})
	}
	return out
}

// lately is the last of the conversation before an entry, in plain words.
func (t *talk) lately(last *entry) string {
	var out []string
	for _, e := range t.entries {
		if e == last {
			break
		}
		out = append(out, "对方："+e.player()+"\n小可："+e.words())
	}
	return strings.Join(out[max(0, len(out)-3):], "\n")
}

// old is how many of the oldest entries make up half of it.
func (t *talk) old(closed func(*entry) bool) int {
	half, sum := t.tokens()/2, 0
	for n, e := range t.entries {
		if !closed(e) {
			return n
		}
		if sum += e.tokens(); sum >= half {
			return n + 1
		}
	}
	return len(t.entries)
}
