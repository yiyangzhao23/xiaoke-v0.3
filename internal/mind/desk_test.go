// A mind with stand-ins, for the tests of this package.

package mind

import (
	"context"
	"encoding/json"
	"strings"
	"sync"
	"testing"

	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
)

// desk is a mind with stand-ins. What the models do is up to each test.
type desk struct {
	*Mind
	mu    sync.Mutex
	lines []string
	runs  []string // tools begun
	asked []string // what each request to a model contained
}

type model func(ctx context.Context, d *desk, on provider.Heard) (provider.Reply, error)

func say(on provider.Heard, s string) provider.Reply {
	on.Text(s)
	return provider.Reply{Text: s, Message: map[string]any{"role": "assistant", "content": s}}
}

func uses(name, args string) provider.Reply {
	return provider.Reply{Calls: []provider.Call{{ID: "1", Name: name, Args: json.RawMessage(args)}}, Message: map[string]any{"role": "assistant"}}
}

func newDesk(t *testing.T, quick, see model, attention Attention, run func(ctx context.Context, d *desk) tool.Result) *desk {
	t.Helper()
	d := &desk{}
	as := func(name string, f model) Model {
		return Model{Name: func() string { return name }, Ask: func(ctx context.Context, _ string, messages []any, _ []tool.Tool, on provider.Heard) (provider.Reply, error) {
			b, _ := json.Marshal(messages)
			d.mu.Lock()
			d.asked = append(d.asked, name+" "+string(b))
			d.mu.Unlock()
			return f(ctx, d, on)
		}}
	}
	m, err := New(Parts{Quick: as("quick", quick), See: as("see", see), Attention: attention,
		Out: func(_ *Turn, l Line) {
			d.mu.Lock()
			d.lines = append(d.lines, l.Say+l.Body)
			d.mu.Unlock()
		},
		Tools: []tool.Tool{{Name: "hands", About: "x", Params: json.RawMessage(`{"type":"object"}`), Sees: true,
			Run: func(ctx context.Context, _ json.RawMessage) tool.Result {
				d.mu.Lock()
				d.runs = append(d.runs, "hands")
				d.mu.Unlock()
				return run(ctx, d)
			}}}})
	if err != nil {
		t.Fatal(err)
	}
	d.Mind = m
	return d
}

func (d *desk) said() string {
	d.mu.Lock()
	defer d.mu.Unlock()
	return strings.Join(d.lines, "")
}

func (d *desk) count(what *[]string) int {
	d.mu.Lock()
	defer d.mu.Unlock()
	return len(*what)
}

func judged(p float64, about ...Matter) provider.Decision {
	d := provider.Decision{Answers: map[string]provider.Answer{}}
	for _, m := range about {
		d.Answers[m] = provider.Answer{P: p, Yes: p >= 0.5}
	}
	return d
}

func always(p float64) Attention {
	return func(_ context.Context, _, _ string, about ...Matter) (provider.Decision, error) {
		return judged(p, about...), nil
	}
}

func block(ctx context.Context) (provider.Reply, error) {
	<-ctx.Done()
	return provider.Reply{}, ctx.Err()
}
