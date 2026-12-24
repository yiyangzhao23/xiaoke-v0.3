// One turn as it stays in the conversation.

package mind

import (
	"strings"
	"unicode/utf8"
)

// All: the whole answer was heard.
const All = -1

// entry is one turn as it stays in the conversation: what the player said,
// what her tools did, and her own lines as far as they were heard.
type entry struct {
	said  string
	notes []string
	lines []Line // Say with End for a whole spoken line, or Body
	heard int    // characters, or All
}

// words is what she said, without her body.
func (e *entry) words() string {
	var b strings.Builder
	for _, l := range e.lines {
		if l.Say != "" {
			b.WriteString(l.Say + "\n")
		}
	}
	return strings.TrimSpace(b.String())
}

// add keeps a line that took effect.
func (e *entry) add(l Line, open bool) {
	if n := len(e.lines); l.Say != "" && open && n > 0 && e.lines[n-1].Say != "" {
		e.lines[n-1].Say += l.Say
		return
	}
	if n := len(e.lines); l.Body != "" && n > 0 && e.lines[n-1].More {
		e.lines[n-1] = l
		return
	}
	if l.Say != "" || l.Body != "" {
		e.lines = append(e.lines, l)
	}
}

// player is the player's side of it, and what the program noted.
func (e *entry) player() string {
	parts := append([]string{e.said}, e.notes...)
	return strings.TrimSpace(strings.Join(parts, "\n"))
}

// own is her side, as she wrote it. A body line goes with the words after
// it, so it is only kept if those had begun. An empty object is silence.
func (e *entry) own() string {
	total := 0
	for _, l := range e.lines {
		total += utf8.RuneCountInString(l.Say)
	}
	left := e.heard
	if left == All || left > total {
		left = total
	}
	var out, body []string
	for _, l := range e.lines {
		if l.Body != "" {
			body = append(body, l.Body)
			continue
		}
		if left == 0 {
			body = nil
			break
		}
		r := []rune(l.Say)
		n := min(left, len(r))
		out = append(append(out, body...), strings.TrimSpace(string(r[:n])))
		body = nil
		left -= n
	}
	if total == 0 && e.heard == 0 {
		body = nil
	}
	if out = append(out, body...); len(out) == 0 {
		return "{}"
	}
	return strings.Join(out, "\n")
}

// tokens is a rough count: this kind of text took 0.7 for a character.
func (e *entry) tokens() int {
	return (utf8.RuneCountInString(e.player())+utf8.RuneCountInString(e.own()))*7/10 + 6
}
