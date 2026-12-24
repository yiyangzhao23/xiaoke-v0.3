// One answer of a model that talks and uses tools: the request, and what comes of it.
// The stream is read in stream.go.

package provider

import (
	"context"
	"encoding/json"

	"xiaoke/internal/tool"
)

// Call is one tool the model wants to use.
type Call struct {
	ID   string
	Name string
	Args json.RawMessage // as written: it may be no JSON at all
}

// Reply is one whole answer: what was said, and what is to be done.
type Reply struct {
	Text  string
	Calls []Call
	// Message is the answer in the form the same model wants it back, with
	// its record of thinking. No other model can read that record.
	Message map[string]any
	In, Out int // tokens
	Cached  int // of In, those charged as repeated
	Cost    float64
	// Model is the one that answered, and Host the company that ran it, as
	// far as the service says so.
	Model, Host string
	Request     int // its number, 0 if none was sent
}

// Heard is told what arrives, in order. Each may be nil.
type Heard struct {
	Text func(string)
	Call func(name string) // a tool call begins
	Raw  func(line []byte) // every piece as the service sent it
}

// mostWritten is the most that one answer may have, in tokens. A model's hidden
// thinking counts too and can be most of it. With 800, drawings broke off.
const mostWritten = 2000

// Converse streams one answer of slot's model to messages, which are in the
// service's own form.
func (c *Client) Converse(ctx context.Context, slot Slot, session string, messages []any, tools []tool.Tool, on Heard) (Reply, error) {
	if slot.Service == Folder {
		return byHand(slot.ID, messages)
	}
	const op = "talk"
	fields := map[string]any{
		"messages": messages, "stream": true, "max_tokens": mostWritten,
		"stream_options": map[string]bool{"include_usage": true},
	}
	if session != "" {
		fields["session_id"] = session
	}
	if len(tools) > 0 {
		fields["tools"] = offered(tools)
	}
	resp, err := c.do(ctx, op, slot, "/chat/completions", fields)
	if err != nil {
		return Reply{}, err
	}
	defer resp.close()
	return readStream(ctx, op, c.Tokens, slot, resp, on)
}

// offered are the tools in the service's form.
func offered(tools []tool.Tool) (list []any) {
	for _, t := range tools {
		list = append(list, map[string]any{"type": "function", "function": map[string]any{
			"name": t.Name, "description": t.About, "parameters": t.Params}})
	}
	return list
}
