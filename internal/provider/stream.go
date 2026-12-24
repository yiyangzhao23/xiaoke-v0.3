// The pieces of a streamed answer, put together to a whole one.

package provider

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"strings"
)

// chunk is one piece as the service sends it.
type chunk struct {
	Model   string          `json:"model"`
	Host    string          `json:"provider"`
	Error   json.RawMessage `json:"error"`
	Usage   *usage          `json:"usage"`
	Choices []choice        `json:"choices"`
}

type choice struct {
	Delta struct {
		Content   string           `json:"content"`
		Reasoning []map[string]any `json:"reasoning_details"`
		Calls     []callPiece      `json:"tool_calls"`
	} `json:"delta"`
	FinishReason string `json:"finish_reason"`
}

// callPiece is a part of the tool call with that index.
type callPiece struct {
	Index    int    `json:"index"`
	ID       string `json:"id"`
	Function struct {
		Name string `json:"name"`
		Args string `json:"arguments"`
	} `json:"function"`
}

// mostCalls is how many tools one answer may call.
const mostCalls = 16

// stream is an answer while it arrives.
type stream struct {
	op       string
	on       Heard
	reply    Reply
	text     strings.Builder
	args     []*strings.Builder // of each call
	thoughts []map[string]any
	finished bool
}

// readStream reads the answer to its end. One that breaks off is an error, and
// then the reply holds only what is known of the request. tokens is told what
// it took, and may be nil.
func readStream(ctx context.Context, op string, tokens func(in, out int), slot Slot, resp *answer, on Heard) (Reply, error) {
	s := &stream{op: op, on: on, reply: Reply{Model: slot.ID, Request: resp.bill.Number}}
	scan := bufio.NewScanner(resp.Body)
	scan.Buffer(make([]byte, 64<<10), 4<<20)
	for scan.Scan() {
		data, ok := strings.CutPrefix(strings.TrimSpace(scan.Text()), "data:")
		if !ok {
			continue // comments keep the connection alive
		}
		if data = strings.TrimSpace(data); data == "[DONE]" {
			s.finished = true
			break
		}
		if on.Raw != nil {
			on.Raw([]byte(data))
		}
		var c chunk
		if json.Unmarshal([]byte(data), &c) != nil {
			return s.reply, s.broken(KindResponse, "bad stream chunk")
		}
		if c.Usage != nil {
			resp.paid(c.Usage)
			s.took(c.Usage)
			if tokens != nil {
				tokens(c.Usage.In, c.Usage.Out)
			}
		}
		if err := s.take(c); err != nil {
			return s.reply, err
		}
	}
	if err := scan.Err(); err != nil {
		return s.reply, classify(op, ctx, err)
	}
	if !s.finished {
		return s.reply, s.broken(KindResponse, "the answer broke off")
	}
	return s.whole(), nil
}

func (s *stream) broken(kind Kind, why string) error {
	return &Error{Op: s.op, Kind: kind, Err: errors.New(why)}
}

func (s *stream) took(u *usage) {
	s.reply.In, s.reply.Out, s.reply.Cached = u.In, u.Out, u.Details.Cached
	if u.Cost != nil {
		s.reply.Cost = *u.Cost
	}
}

// take adds one piece, and tells of what is new in it.
func (s *stream) take(c chunk) error {
	if c.Model != "" {
		s.reply.Model = c.Model
	}
	if c.Host != "" {
		s.reply.Host = c.Host
	}
	if len(c.Error) > 0 && string(c.Error) != "null" {
		return s.broken(KindServer, "the answer broke off")
	}
	for _, choice := range c.Choices {
		if words := choice.Delta.Content; words != "" {
			s.text.WriteString(words)
			if s.on.Text != nil {
				s.on.Text(words)
			}
		}
		s.thoughts = joinThoughts(s.thoughts, choice.Delta.Reasoning)
		for _, piece := range choice.Delta.Calls {
			if piece.Index < 0 || piece.Index >= mostCalls {
				return s.broken(KindResponse, "too many tool calls")
			}
			s.call(piece)
		}
		switch choice.FinishReason {
		case "length":
			return s.broken(KindResponse, "the answer was cut off")
		case "error":
			return s.broken(KindServer, "the answer broke off")
		case "":
		default:
			s.finished = true
		}
	}
	return nil
}

func (s *stream) call(piece callPiece) {
	for len(s.reply.Calls) <= piece.Index {
		s.reply.Calls = append(s.reply.Calls, Call{})
		s.args = append(s.args, &strings.Builder{})
	}
	call := &s.reply.Calls[piece.Index]
	if piece.ID != "" {
		call.ID = piece.ID
	}
	if piece.Function.Name != "" && call.Name == "" {
		call.Name = piece.Function.Name
		if s.on.Call != nil {
			s.on.Call(call.Name)
		}
	}
	s.args[piece.Index].WriteString(piece.Function.Args)
}

// whole is the answer, with the message in the form its model wants back.
func (s *stream) whole() Reply {
	r := s.reply
	r.Text = s.text.String()
	r.Message = map[string]any{"role": "assistant", "content": r.Text}
	var calls []any
	for i := range r.Calls {
		r.Calls[i].Args = json.RawMessage(s.args[i].String())
		calls = append(calls, map[string]any{"id": r.Calls[i].ID, "type": "function", "function": map[string]any{
			"name": r.Calls[i].Name, "arguments": s.args[i].String()}})
	}
	if calls != nil {
		r.Message["tool_calls"] = calls
	}
	if s.thoughts != nil {
		r.Message["reasoning_details"] = s.thoughts
	}
	return r
}

// joinThoughts puts the pieces of one record of thinking together again: a
// text that goes on is one record, everything else stays as it came.
func joinThoughts(all, more []map[string]any) []map[string]any {
	for _, m := range more {
		if n := len(all); n > 0 && all[n-1]["type"] == m["type"] && all[n-1]["index"] == m["index"] {
			joined := false
			for _, k := range []string{"text", "summary"} {
				a, ok1 := all[n-1][k].(string)
				b, ok2 := m[k].(string)
				if ok1 && ok2 {
					all[n-1][k], joined = a+b, true
				}
			}
			if joined {
				for k, v := range m {
					if all[n-1][k] == nil {
						all[n-1][k] = v
					}
				}
				continue
			}
		}
		all = append(all, m)
	}
	return all
}
