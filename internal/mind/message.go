// The messages of a request, and their form for the service.

package mind

import (
	"strings"

	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
)

// message is one of a request. raw, if set, goes as it is.
type message struct {
	role  string
	id    string // of the call a tool answers
	parts []part
	raw   map[string]any
}

type part struct {
	text    string
	picture *tool.Picture
}

// keptPictures is how many pictures of a turn are sent along with a request.
const keptPictures = 2

// wire puts messages into the service's form. Only the newest pictures go.
func wire(messages []message, m Model) []any {
	out := make([]any, len(messages))
	pictures := 0
	for i := len(messages) - 1; i >= 0; i-- {
		x := messages[i]
		if x.raw != nil {
			out[i] = x.raw
			continue
		}
		plain := true
		parts := make([]any, len(x.parts))
		for k := len(x.parts) - 1; k >= 0; k-- {
			p := x.parts[k]
			if p.picture == nil {
				parts[k] = provider.Part{Text: p.text}.Wire()
				continue
			}
			if pictures++; pictures > keptPictures {
				parts[k] = provider.Part{Text: faraway}.Wire()
				continue
			}
			plain = false
			image := provider.Part{JPEG: p.picture.JPEG}
			if m.Detail != nil {
				image.Detail = m.Detail(p.picture.Fine)
			}
			parts[k] = image.Wire()
		}
		o := map[string]any{"role": x.role}
		if x.id != "" {
			o["tool_call_id"] = x.id
		}
		if plain {
			var b strings.Builder
			for _, p := range parts {
				b.WriteString(p.(map[string]any)["text"].(string))
			}
			o["content"] = b.String()
		} else {
			o["content"] = parts
		}
		out[i] = o
	}
	return out
}
