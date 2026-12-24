// What she has learnt, for her mind and for her body.

package book

import (
	"encoding/json"
	"maps"
	"slices"
	"strings"
)

func (b *Book) learnt() []Page {
	return slices.SortedFunc(maps.Values(b.learn), func(x, y Page) int { return y.At.Compare(x.At) })
}

// List is what she has learnt, the newest first, for the mind that calls it.
func (b *Book) List() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	var out []string
	for _, p := range b.learnt() {
		if len(out) == mostListed {
			break
		}
		if p.About != "" && plain(p.About) != plain(p.Name) {
			out = append(out, p.Name+"（"+p.About+"）")
		} else {
			out = append(out, p.Name)
		}
	}
	return strings.Join(out, "；")
}

// Moves is what she has learnt, for her body: by name, each a line with its
// other names.
func (b *Book) Moves() map[string]map[string]any {
	b.mu.Lock()
	defer b.mu.Unlock()
	out := map[string]map[string]any{}
	for _, p := range b.learn {
		var line map[string]any
		if json.Unmarshal(p.Line, &line) != nil {
			continue
		}
		line["zh"], line["also"] = p.Name, p.Also
		out[p.Name] = line
	}
	return out
}
