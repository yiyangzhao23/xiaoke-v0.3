package talk

import (
	"bytes"
	"context"
	"encoding/json"

	"xiaoke/body"
	"xiaoke/internal/tool"
)

// me is the part of look that turns it to her. A wave or a V needs none.
const me = `"me":{"type":"string","description":"不看窗口，照镜子看自己：写一行身体动作，先看做出来什么样，对方看不到；写 {} 看你现在。难的动作没把握，或对方说你做得不对，才用"},`

// reflect asks the page for a picture of her: as she stands now, or as she
// would look doing a line. It needs no shared window.
func (c *Conversation) reflect(ctx context.Context, line string) ([]byte, []string, error) {
	c.post(func() {
		// The window has no part in this: no hint is offered after it, and
		// trying a movement twice may take longer than an answer about a picture.
		if c.reflected = true; c.t != nil {
			c.t.asked = false
		}
	})
	pic, cannot, err := c.pictures.mirror(ctx, line)
	if cannot == "" {
		return pic, nil, err
	}
	return pic, []string{cannot}, err
}

// withMirror lets her turn look on herself, or on a line before she does it.
func withMirror(tools []tool.Tool, reflect body.Reflect) []tool.Tool {
	mirror := body.Mirror(reflect)
	for i, look := range tools {
		if look.Name != "look" {
			continue
		}
		start := []byte(`"properties":{`)
		tools[i].Params = bytes.Replace(look.Params, start, append(start, me...), 1)
		tools[i].Run = func(ctx context.Context, args json.RawMessage) tool.Result {
			var a struct{ Me json.RawMessage }
			_ = json.Unmarshal(args, &a)
			line := string(bytes.TrimSpace(a.Me))
			switch line {
			case "", "null", `""`:
				return look.Run(ctx, args)
			case "{}", `"{}"`:
				line = `""`
			}
			b, _ := json.Marshal(map[string]json.RawMessage{"line": json.RawMessage(line)})
			r := mirror.Run(ctx, b)
			for i := range r.Pictures {
				r.Pictures[i].Fine = true // fingers are small
			}
			return r
		}
	}
	return tools
}
