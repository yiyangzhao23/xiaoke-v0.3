package mind

import (
	"context"
	"testing"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
)

// Wherever she is, stopping ends it within the time promised, and after it
// nothing more is said, moved or begun.
func TestStopAtEveryPoint(t *testing.T) {
	never := func(ctx context.Context, _ *desk, _ provider.Heard) (provider.Reply, error) { return block(ctx) }
	call := func(context.Context, *desk, provider.Heard) (provider.Reply, error) { return uses("hands", "{}"), nil }
	still := func(ctx context.Context, _ *desk) tool.Result { <-ctx.Done(); return tool.Result{Text: "停了。"} }
	for name, x := range map[string]struct {
		quick, see model
		attention  Attention
		run        func(context.Context, *desk) tool.Result
	}{
		"before the first word": {never, never, always(0), still},
		"while her words wait for attention": {func(ctx context.Context, _ *desk, on provider.Heard) (provider.Reply, error) {
			return say(on, "好。\n"), nil
		}, never, func(ctx context.Context, _, _ string, _ ...Matter) (provider.Decision, error) {
			<-ctx.Done()
			return provider.Decision{}, ctx.Err()
		}, still},
		"between a word and a call": {func(ctx context.Context, _ *desk, on provider.Heard) (provider.Reply, error) {
			on.Text("我来")
			time.Sleep(200 * time.Millisecond) // the service has not heard of it yet
			on.Text("点。\n")
			return uses("hands", "{}"), nil
		}, never, always(0), still},
		"while a tool runs":           {call, never, always(0), still},
		"a tool that will not let go": {call, never, always(0), func(context.Context, *desk) tool.Result { time.Sleep(3 * time.Second); return tool.Result{} }},
		"while a request waits for the click": {call, never, always(0), func(ctx context.Context, d *desk) tool.Result {
			d.Waiting(true)
			defer d.Waiting(false)
			return still(ctx, d)
		}},
		"while the seeing mind thinks": {never, never, always(1), still},
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			d := newDesk(t, x.quick, x.see, x.attention, x.run)
			turn := d.Begin(context.Background(), In{Words: "点一下", Shared: true})
			time.Sleep(100 * time.Millisecond)
			begun := time.Now()
			turn.Stop()
			said, runs, asked := d.said(), d.count(&d.runs), d.count(&d.asked)
			if turn.End().Err == nil {
				t.Error("it does not know that it was stopped")
			}
			if took := time.Since(begun); took > letGo+100*time.Millisecond {
				t.Errorf("took %v", took)
			}
			time.Sleep(400 * time.Millisecond)
			if d.said() != said || d.count(&d.runs) != runs || d.count(&d.asked) != asked {
				t.Errorf("went on after the stop: %q then %q, tools %d then %d, requests %d then %d", said, d.said(), runs, d.count(&d.runs), asked, d.count(&d.asked))
			}
		})
	}
}

// After the player refused, no tool runs in this turn, and a model that
// keeps calling is not asked for ever. Nor is one that keeps promising.
func TestNoEndlessTurns(t *testing.T) {
	call := func(context.Context, *desk, provider.Heard) (provider.Reply, error) { return uses("hands", "{}"), nil }
	d := newDesk(t, call, call, always(0), func(context.Context, *desk) tool.Result { return tool.Result{Text: "没点头。", Over: true} })
	d.Begin(context.Background(), In{Words: "点", Shared: true}).End()
	if d.count(&d.runs) != 1 || d.count(&d.asked) != 2 {
		t.Errorf("refused: %d tools, %d requests", d.count(&d.runs), d.count(&d.asked))
	}
	d = newDesk(t, call, call, always(0), func(context.Context, *desk) tool.Result { return tool.Result{Text: "点了。"} })
	d.Begin(context.Background(), In{Words: "点", Shared: true}).End()
	if d.count(&d.runs) != mostCalls {
		t.Errorf("cap: %d tools", d.count(&d.runs))
	}
	promise := func(_ context.Context, _ *desk, on provider.Heard) (provider.Reply, error) {
		return say(on, "我来点。\n"), nil
	}
	d = newDesk(t, promise, promise, func(context.Context, string, string, ...Matter) (provider.Decision, error) {
		return judged(1, Promised), nil
	}, nil)
	d.Begin(context.Background(), In{Words: "点", Shared: true}).End()
	if d.count(&d.asked) != 2 {
		t.Errorf("promised: asked %d times", d.count(&d.asked))
	}
}
