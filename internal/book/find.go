// Looking a movement up by a name, also in somebody's words.

package book

import (
	"maps"
	"slices"
	"strings"
)

// Find looks a movement up by any of its names: what she has learnt first.
func (b *Book) Find(name string) (Page, bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.find(name)
}

func (b *Book) find(name string) (Page, bool) {
	name = plain(name)
	for _, all := range []map[string]Page{b.learn, b.given} {
		if p, ok := all[name]; ok && name != "" {
			return p, true
		}
		for _, k := range slices.Sorted(maps.Keys(all)) {
			if p := all[k]; name != "" && slices.ContainsFunc(append(p.Also, p.About), func(also string) bool { return plain(also) == name }) {
				return p, true
			}
		}
	}
	return Page{}, false
}

// Names are all the names of her movements that are long enough to be found in
// a sentence.
func (b *Book) Names() (out []string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for _, all := range []map[string]Page{b.learn, b.given} {
		for _, p := range all {
			out = append(append(out, p.Name), p.Also...)
			if p.By == "given" {
				out = append(out, p.About) // her first ones have a Chinese name there
			}
		}
	}
	return out
}

// Named says whether one of the names stands in somebody's words.
func Named(words string, names []string) bool {
	// "鞠个躬" is "鞠躬".
	bare := func(s string) string { return strings.ReplaceAll(plain(s), "个", "") }
	words = bare(words)
	return slices.ContainsFunc(names, func(name string) bool {
		name = bare(name)
		return len([]rune(name)) > 1 && strings.Contains(words, name)
	})
}
