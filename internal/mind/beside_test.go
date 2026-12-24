package mind

import (
	"context"
	"strings"
	"sync"
	"testing"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
)

// A spoken yes is no click: it neither starts nor ends the wait. Taking it
// back ends it.
func TestWordsWhileARequestWaits(t *testing.T) {
	ended := make(chan struct{})
	n := 0
	d := newDesk(t, func(_ context.Context, d *desk, on provider.Heard) (provider.Reply, error) {
		d.mu.Lock()
		n++
		k := n
		d.mu.Unlock()
		if k == 1 {
			return uses("hands", `{"task":"点灯"}`), nil
		}
		if k == 2 { // it tries to use the hands all the same
			return uses("hands", "{}"), nil
		}
		return say(on, "点一下那个按钮就行。\n"), nil
	}, nil, func(_ context.Context, known, words string, _ ...Matter) (provider.Decision, error) {
		if words == "算了" {
			return judged(1, Changes), nil
		}
		return provider.Decision{}, nil
	}, func(ctx context.Context, d *desk) tool.Result {
		d.Waiting(true)
		defer d.Waiting(false)
		<-ctx.Done()
		close(ended)
		return tool.Result{Text: "没点头。", Over: true}
	})
	first := d.Begin(context.Background(), In{Words: "点灯", Shared: true})
	for d.count(&d.runs) == 0 {
		time.Sleep(time.Millisecond)
	}
	time.Sleep(20 * time.Millisecond)
	d.Begin(context.Background(), In{Words: "好", Shared: true}).End()
	if first.over() || d.count(&d.runs) != 1 {
		t.Fatal("a spoken yes started or ended something")
	}
	if !strings.Contains(d.said(), "按钮") {
		t.Error("she said nothing to it")
	}
	d.Begin(context.Background(), In{Words: "算了", Shared: true}).End()
	select {
	case <-ended:
	case <-time.After(time.Second):
		t.Fatal("the request still waits after it was taken back")
	}
}

// Words said while her hands are at work leave them alone if they are about
// something else. If nobody can say, or she is spoken to again before it is
// clear, her hands stop.
func TestWordsWhileHerHandsAreAtWork(t *testing.T) {
	for name, x := range map[string]struct {
		halts float64
		err   error
		again bool
		on    bool
	}{
		"a cheer": {halts: 0.1, on: true}, "stop": {halts: 0.9}, "nobody knows": {err: context.DeadlineExceeded}, "broken off": {again: true},
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			call := func(context.Context, *desk, provider.Heard) (provider.Reply, error) { return uses("hands", "{}"), nil }
			var said sync.Mutex
			n := 0
			d := newDesk(t, func(ctx context.Context, d *desk, on provider.Heard) (provider.Reply, error) {
				said.Lock()
				n++
				first := n == 1
				said.Unlock()
				if first {
					return call(ctx, d, on)
				}
				return say(on, "好。\n"), nil
			}, func(_ context.Context, _ *desk, on provider.Heard) (provider.Reply, error) {
				return say(on, "嗯。\n"), nil
			},
				func(ctx context.Context, known, words string, about ...Matter) (provider.Decision, error) {
					if about[0] == Halts && x.again && words == "停" {
						<-ctx.Done()
						return provider.Decision{}, ctx.Err()
					}
					return judged(x.halts, Halts), x.err
				}, func(ctx context.Context, d *desk) tool.Result {
					d.Acting(true)
					defer d.Acting(false)
					<-ctx.Done()
					return tool.Result{Text: "停了。"}
				})
			first := d.Begin(context.Background(), In{Words: "点灯"})
			defer first.Stop()
			for d.count(&d.runs) == 0 {
				time.Sleep(time.Millisecond)
			}
			time.Sleep(20 * time.Millisecond)
			next := d.Begin(context.Background(), In{Words: "停"})
			if x.again {
				time.Sleep(20 * time.Millisecond)
				next = d.Begin(context.Background(), In{Words: "谢谢"})
			}
			<-next.Decided()
			next.End()
			time.Sleep(50 * time.Millisecond)
			if first.over() == x.on {
				t.Errorf("her hands went on: %v", !first.over())
			}
		})
	}
}
