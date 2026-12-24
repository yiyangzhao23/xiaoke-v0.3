package journal

import (
	"encoding/json"
	"slices"
	"strings"

	"xiaoke/internal/mind"
)

// Trace takes one line at a time: times, costs and counts, and no words of the
// player or of hers. nil: nobody wants it.
type Trace func(line map[string]any)

// Put writes a line, if somebody wants it.
func (t Trace) Put(line map[string]any) {
	if t != nil {
		t(line)
	}
}

// Step writes one step of her thinking.
func (t Trace) Step(s mind.Step) {
	if t == nil {
		return
	}
	r := map[string]any{"mind": s.Kind, "thought": s.Turn, "ms": s.At.Milliseconds()}
	if s.Took > 0 {
		r["took"] = s.Took.Milliseconds()
	}
	if s.Who != "" {
		r["who"] = s.Who
	}
	if s.Model != "" {
		r["model"] = s.Model
	}
	if s.About != "" {
		r["about"], r["p"], r["yes"] = s.About, s.P, s.Yes
	}
	if s.Cost > 0 {
		r["cost"] = s.Cost
	}
	if s.Kind == "body" {
		r["line"] = movement(s.Text)
	}
	if s.Reply != nil {
		r["in"], r["out"], r["cached"], r["calls"] = s.Reply.In, s.Reply.Out, s.Reply.Cached, len(s.Reply.Calls)
		if s.Reply.Host != "" {
			r["host"] = s.Reply.Host
		}
	}
	if s.Err != nil {
		r["failed"] = Why(s.Err)
	}
	t(r)
}

// sheets are the names for what she draws or writes on.
var sheets = []string{"paper", "draw", "board", "sheet"}

// movement is a line for her body without what is on her paper, which may be
// words. A line that is no JSON is kept as far as it surely holds none.
func movement(line string) string {
	onSheet := func(s string) bool {
		s = strings.ToLower(s)
		return slices.ContainsFunc(sheets, func(name string) bool { return strings.Contains(s, name) })
	}
	const drawn = "…"
	words := func(s string) int {
		return strings.IndexFunc(s, func(r rune) bool { return r == '<' || r == '\\' || r > 0x2000 })
	}
	var parts map[string]json.RawMessage
	if json.Unmarshal([]byte(line), &parts) != nil {
		at := words(line)
		for _, name := range sheets {
			if i := strings.Index(strings.ToLower(line), name); i >= 0 && (at < 0 || i < at) {
				at = i
			}
		}
		if at >= 0 {
			line = line[:at] + drawn
		}
		return Short(line)
	}
	for k, v := range parts {
		s := string(v)
		if onSheet(k) && s != `""` || words(s) >= 0 || onSheet(s) {
			parts[k] = json.RawMessage(`"` + drawn + `"`)
		}
	}
	b, err := json.Marshal(parts)
	if err != nil {
		return drawn
	}
	return string(b)
}
