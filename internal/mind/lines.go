// Sorting what a model writes into speech and lines for her body, while it arrives.
// What a body line means is not known here.

package mind

import (
	"encoding/json"
	"regexp"
	"slices"
	"strings"
)

// Line is something that takes effect. One field is set, and End beside Say.
type Line struct {
	Say string // words to be spoken, as they arrive
	End bool   // the spoken line ends here
	// Body is for her body and goes with the words after it. It is as the
	// model wrote it, whole JSON or not: the body has the only reader.
	Body string
	// More: she is still writing Body, a drawing. It holds what is closed so
	// far, and the next one, with more or the whole, takes its place.
	More bool
	// Looking: she needs some seconds now and has said nothing yet. The
	// program says one of its short lines; it enters no conversation.
	Looking bool
	// Skipped is a line that is neither speech nor body, such as （微笑）.
	Skipped string
}

// mostBody is the longest line her body gets, in bytes: a drawing of many
// strokes.
const mostBody = 8000

// stroke is the end of a part of a drawing that can be seen.
var stroke = regexp.MustCompile(`(/|</([a-z]+))>$`)

// reader sorts a stream into lines. A spoken line is handed on while it is
// still being written, so that her voice can begin.
type reader struct {
	out  func(Line)
	line strings.Builder
	kind byte // 0 nothing yet, t spoken, { body, ( perhaps a stage direction, ` a fence
}

func (r *reader) feed(s string) {
	from := 0 // of the spoken piece not yet handed on
	for i, c := range s {
		if c == '\n' {
			if r.kind == 't' && i > from {
				r.out(Line{Say: s[from:i]})
			}
			r.end()
			from = i + 1
			continue
		}
		if r.kind == 0 {
			switch c {
			case ' ', '\t', '\r', '\ufeff':
				from = i + len(string(c))
				continue
			case '{':
				r.kind = '{'
			case '(', '（':
				r.kind = '('
			case '`':
				r.kind = '`'
			default:
				r.kind = 't'
				from = i
			}
		}
		if r.kind == 't' {
			if c != '{' {
				continue
			}
			// Nobody says a brace: her body begins on the same line.
			if i > from {
				r.out(Line{Say: s[from:i]})
			}
			r.out(Line{End: true})
			r.kind = '{'
		}
		r.line.WriteRune(c)
		if r.kind == '{' && c == '>' {
			r.grown()
		}
	}
	if r.kind == 't' && from < len(s) {
		r.out(Line{Say: s[from:]})
	}
}

// grown hands on a drawing with the stroke that has just been closed, so that
// she can draw while the rest is being written.
func (r *reader) grown() {
	line := strings.TrimSpace(r.line.String())
	m := stroke.FindStringSubmatch(line)
	if m == nil || m[2] == "g" || m[2] == "svg" || len(line) > mostBody {
		return
	}
	if line += closing(line); json.Valid([]byte(line)) {
		r.out(Line{Body: line, More: true})
	}
}

// closing is what a piece of JSON lacks to be whole.
func closing(s string) string {
	var open []byte
	words, escaped := false, false
	for _, c := range []byte(s) {
		switch {
		case escaped:
			escaped = false
		case words && c == '\\':
			escaped = true
		case c == '"':
			words = !words
		case words:
		case c == '{':
			open = append(open, '}')
		case c == '[':
			open = append(open, ']')
		case (c == '}' || c == ']') && len(open) > 0:
			open = open[:len(open)-1]
		}
	}
	if words {
		open = append(open, '"')
	}
	slices.Reverse(open)
	return string(open)
}

// end closes the line that is open.
func (r *reader) end() {
	kind, line := r.kind, strings.TrimSpace(r.line.String())
	if kind == '{' && len(line) < 4000 && strings.ContainsAny(line[len(line)-1:], "{[,:") {
		r.line.WriteByte(' ')
		return // an object written over several lines
	}
	r.kind = 0
	r.line.Reset()
	switch kind {
	case 't':
		r.out(Line{End: true})
	case '{':
		// Words after a whole object are speech.
		d := json.NewDecoder(strings.NewReader(line))
		var o map[string]json.RawMessage
		at := int64(len(line))
		if d.Decode(&o) == nil {
			at = d.InputOffset()
		}
		if len(o) > 0 || at == int64(len(line)) && line != "{}" {
			r.out(Line{Body: strings.ToValidUTF8(line[:min(at, mostBody)], "")})
		}
		if rest := strings.TrimSpace(line[at:]); rest != "" {
			r.feed(rest)
			r.end()
		}
	case '(':
		if strings.HasSuffix(line, ")") || strings.HasSuffix(line, "）") {
			r.out(Line{Skipped: line})
			return
		}
		r.out(Line{Say: line})
		r.out(Line{End: true})
	case '`':
		if line = strings.Trim(line, "`"); line != "" && !strings.EqualFold(line, "json") {
			r.feed(line)
			r.end()
		}
	}
}

// close ends the stream, also in the middle of an object.
func (r *reader) close() {
	if r.kind == 0 {
		return
	}
	r.end()
	if r.kind == '{' {
		line := strings.TrimSpace(r.line.String())
		r.kind = 0
		r.line.Reset()
		r.out(Line{Body: strings.ToValidUTF8(line[:min(len(line), mostBody)], "")})
	}
}
