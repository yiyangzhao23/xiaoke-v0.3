// Package body gives Go what a model reads about her body, and the mirror in which
// she looks at herself. The body itself is TypeScript, in src/; README.md here tells
// how to add to it.
//
//   - body.go embeds the files of data/: page.txt and more.json, which
//     tools/words.mjs makes, her words (score.json), her movements (skills.json)
//     and pieces (pieces/).
//   - mirror.go is the tool that shows her a picture of herself.
package body

import (
	"embed"
	"encoding/json"
	"maps"
	"slices"
	"strings"
	"unicode"
)

// Page is what is always in front of the model: at most 2,400 characters
// (tools/words.mjs sees to that).
//
//go:embed data/page.txt
var Page string

// Skills are the movements she has from the beginning, and her moods.
//
//go:embed data/skills.json
var Skills []byte

// pieces are movements written with care, each a page for her book.
//
//go:embed data/pieces/*.json
var pieces embed.FS

// Pieces are those pages, as their files have them.
func Pieces() (out [][]byte) {
	files, _ := pieces.ReadDir("data/pieces")
	for _, f := range files {
		if text, err := pieces.ReadFile("data/pieces/" + f.Name()); err == nil {
			out = append(out, text)
		}
	}
	return out
}

//go:embed data/more.json
var more []byte

//go:embed data/score.json
var score []byte

// Names are the Chinese names of what her body, head and hands can do.
var Names = func() (out []string) {
	var tables map[string]json.RawMessage
	if err := json.Unmarshal(score, &tables); err != nil {
		panic("score.json: " + err.Error())
	}
	for _, part := range []string{"body", "head", "move", "fingers"} {
		var words map[string]struct {
			Zh   string
			Also []string
		}
		if err := json.Unmarshal(tables[part], &words); err != nil {
			panic("score.json: " + err.Error())
		}
		for _, w := range words {
			// After a comma stands how to use it.
			name, _, _ := strings.Cut(w.Zh, "，")
			out = append(out, strings.Split(name, "、")...)
			for _, other := range w.Also {
				if strings.ContainsFunc(other, func(r rune) bool { return unicode.Is(unicode.Han, r) }) {
					out = append(out, other)
				}
			}
		}
	}
	return out
}()

// More is what it can ask for, by topic.
var More = func() (m map[string]string) {
	if err := json.Unmarshal(more, &m); err != nil {
		panic("more.json: " + err.Error())
	}
	return m
}()

// Whole is the page with all that can be asked for, for a mind that has the
// time to read it.
func Whole() string {
	out := Page
	for _, topic := range slices.Sorted(maps.Keys(More)) {
		out += "\n## " + topic + "\n" + More[topic] + "\n"
	}
	return out
}
