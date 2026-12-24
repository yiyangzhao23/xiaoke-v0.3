//go:build darwin || linux

// Words that may well come up, spelled in the pieces that the recognizer writes with.

package ear

import (
	"math"
	"os"
	"slices"
	"strings"
	"unicode"
)

// expected is how much an expected word is favoured. With 1.5 and 135 names it
// writes a third more sentences with a name in them exactly, and others as well
// as without the names. With 3 and more it hears names that nobody has said.
const expected = 1.5

// pieces reads what the recognizer writes with, and how rare each piece is. The
// list goes from the common to the rare, so its place in the list is a guess.
func pieces(tokens string) (map[string]float64, error) {
	b, err := os.ReadFile(tokens)
	if err != nil {
		return nil, err
	}
	all := map[string]float64{}
	for line := range strings.Lines(string(b)) {
		if i := strings.LastIndexByte(line, ' '); i > 0 {
			all[line[:i]] = 3 + math.Log(float64(len(all)+1))
		}
	}
	return all, nil
}

// split takes a word apart into the recognizer's pieces, as few and as common
// ones as there are. It is nil if the word cannot be written with them.
func (r *recognizer) split(word string) []string {
	word = "▁" + word // so begins what stands at the beginning of a word
	type way struct {
		cost float64
		by   []string
	}
	ways := make([]*way, len(word)+1)
	ways[0] = &way{}
	for from := range word {
		w := ways[from]
		if w == nil {
			continue
		}
		for to := from + 1; to <= len(word); to++ {
			rare, ok := r.pieces[word[from:to]]
			if ok && (ways[to] == nil || w.cost+rare < ways[to].cost) {
				ways[to] = &way{w.cost + rare, append(slices.Clone(w.by), word[from:to])}
			}
		}
	}
	if last := ways[len(word)]; last != nil {
		return last.by
	}
	return nil
}

// spelled is the expected words in the recognizer's pieces: each Chinese
// character for itself, and Latin letters as capitals. A word it cannot write
// is left out: with one such word it would expect none of them.
func (r *recognizer) spelled(words []string) string {
	var out []string
next:
	for _, w := range words {
		var b strings.Builder
		n := 0
		for _, l := range strings.ToUpper(w) {
			switch {
			case unicode.Is(unicode.Han, l):
				b.WriteString(" " + string(l) + " ")
				n++
			case l < 0x80 && unicode.IsLetter(l):
				b.WriteRune(l)
				n++
			default:
				b.WriteByte(' ')
			}
		}
		// One character for itself is no name: it would be heard everywhere.
		if n < 2 {
			continue
		}
		var all []string
		for _, part := range strings.Fields(b.String()) {
			by := r.split(part)
			if by == nil {
				continue next
			}
			all = append(all, by...)
		}
		out = append(out, strings.Join(all, " "))
	}
	return strings.Join(out, "/")
}
