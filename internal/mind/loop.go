// Asking a model again and again, until it uses no more tools.
// The tools themselves are run in hands.go.

package mind

import (
	"context"
	"maps"
	"slices"
	"strings"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
)

// offered are the tools she can use now.
func (t *Turn) offered() []tool.Tool {
	return t.m.offers(t.in.Shared, t.in.Camera)
}

// ask sends one request and lets its lines out as they come.
func (t *Turn) ask(ctx context.Context, m Model, messages []message, out func(Line)) (provider.Reply, error) {
	begun := time.Now()
	lines := &reader{out: out}
	r, err := m.Ask(ctx, t.m.Session, wire(messages, m), t.offered(), provider.Heard{Text: lines.feed, Call: func(string) { lines.close() }})
	if ctx.Err() == nil {
		lines.close()
	}
	t.note(Step{Kind: "answered", Who: string(m.Place), Model: r.Model, Took: time.Since(begun), Cost: r.Cost, Reply: &r, Err: err})
	return r, err
}

// loop goes on until she uses no more tools. r is a first answer that is
// there already.
func (t *Turn) loop(m Model, messages []message, r *provider.Reply) error {
	asked := false // once more, because she promised something
	for {
		if r == nil {
			got, err := t.ask(t.ctx, m, messages, t.emit)
			if next, ok := t.instead(m, err); ok {
				m, messages = next, thoughtless(messages)
				continue
			}
			if err != nil {
				return err
			}
			r = &got
		}
		if t.ctx.Err() != nil {
			return t.ctx.Err()
		}
		if len(r.Calls) == 0 {
			if asked || t.calls > 0 || !t.in.Shared || t.beside || strings.TrimSpace(t.spoken()) == "" {
				return nil
			}
			asked = true
			yes := t.is(Promised, t.shown())
			if !yes || t.ctx.Err() != nil {
				return nil
			}
			t.note(Step{Kind: "promised"})
			messages = append(messages, message{raw: r.Message}, message{role: "user", parts: []part{{text: notYet}}})
			r = nil
			continue
		}
		told := t.told
		results, sees := t.use(r.Calls)
		if t.ctx.Err() != nil || told { // she knew, and called again
			return t.ctx.Err()
		}
		enough := t.spoken() != ""
		for _, x := range results {
			enough = enough && x.Enough
		}
		if enough {
			return nil
		}
		if sees && !t.poor && m.Name() != t.strong().Name() {
			messages, m = t.handOver(messages, r, results), t.strong()
			t.goesOn(m, "the quick one used a tool that shows something")
		} else {
			messages = append(messages, message{raw: r.Message})
			for i, x := range results {
				messages = append(messages, message{role: "tool", id: r.Calls[i].ID,
					parts: append([]part{{text: report(x)}}, t.pictures(x.Pictures)...)})
			}
		}
		r = nil
	}
}

// thoughtless leaves out one model's record of its thinking, which is of no
// use to another.
func thoughtless(messages []message) []message {
	out := slices.Clone(messages)
	for i, x := range out {
		if x.raw != nil {
			out[i].raw = maps.Clone(x.raw)
			delete(out[i].raw, "reasoning_details")
		}
	}
	return out
}

// handOver lets the seeing mind go on from here. The other one's record of
// thinking is of no use to it, so it gets the results as ordinary input.
func (t *Turn) handOver(messages []message, r *provider.Reply, results []tool.Result) []message {
	// What came after the player's words were rounds of the quick mind.
	for i, x := range messages {
		if x.raw != nil {
			messages = messages[:i:i]
			break
		}
	}
	parts := []part{{text: "\n" + strings.Join(t.did, "")}}
	for _, x := range results {
		parts = append(parts, t.pictures(x.Pictures)...)
	}
	parts = append(parts, part{text: goOn})
	t.m.mu.Lock()
	said := ""
	if t.e.words() != "" {
		said = t.e.own()
	}
	t.m.mu.Unlock()
	if said == "" {
		last := messages[len(messages)-1]
		last.parts = append(last.parts[:len(last.parts):len(last.parts)], parts...)
		return append(messages[:len(messages)-1:len(messages)-1], last)
	}
	return append(messages, message{role: "assistant", parts: []part{{text: said}}}, message{role: "user", parts: parts})
}
