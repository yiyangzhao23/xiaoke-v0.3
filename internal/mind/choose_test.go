package mind

import (
	"context"
	"strings"
	"testing"
	"time"

	"xiaoke/internal/provider"
)

// Words of the quick mind that attention overrules are never heard, and
// their request is not broken off, or it would count at its highest price.
func TestOverruledWordsAreNotHeard(t *testing.T) {
	broken := make(chan bool, 1)
	d := newDesk(t, func(ctx context.Context, _ *desk, on provider.Heard) (provider.Reply, error) {
		on.Text("我猜是红的。\n")
		select {
		case <-ctx.Done():
			broken <- true
		case <-time.After(150 * time.Millisecond):
			broken <- false
		}
		return provider.Reply{}, nil
	}, func(_ context.Context, _ *desk, on provider.Heard) (provider.Reply, error) {
		return say(on, "是蓝的。\n"), nil
	}, func(context.Context, string, string, ...Matter) (provider.Decision, error) {
		time.Sleep(50 * time.Millisecond)
		return judged(1, Needs), nil
	}, nil)
	d.Begin(context.Background(), In{Words: "那盏灯什么颜色", Shared: true}).End()
	if <-broken {
		t.Error("the request was broken off")
	}
	if s := d.said(); s != "是蓝的。" {
		t.Errorf("heard %q", s)
	}
}

// A model that the account may not use leaves nobody without an answer, and it
// is not asked again at every turn.
func TestAnotherAnswersForARefusedModel(t *testing.T) {
	no := func(name string) model {
		return func(context.Context, *desk, provider.Heard) (provider.Reply, error) {
			return provider.Reply{}, &provider.Error{Kind: provider.KindModel, Model: name}
		}
	}
	yes := func(_ context.Context, _ *desk, on provider.Heard) (provider.Reply, error) {
		return say(on, "我在。\n"), nil
	}
	for name, who := range map[string]struct {
		quick, see model
		needs      float64 // whether the window is needed
	}{"see": {yes, no("see"), 1}, "quick": {no("quick"), yes, 0}} {
		d := newDesk(t, who.quick, who.see, always(who.needs), nil)
		for _, want := range []int{1, 1, 2} { // so often it has been asked by then
			if want == 2 {
				d.Unbar()
			}
			if end := d.Begin(context.Background(), In{Words: "你在吗", Shared: true}).End(); end.Err != nil || end.Silent {
				t.Errorf("%s: %+v", name, end)
			}
			asked := 0
			d.mu.Lock()
			for _, a := range d.asked {
				if strings.HasPrefix(a, name+" ") {
					asked++
				}
			}
			d.mu.Unlock()
			if asked != want {
				t.Errorf("%s was asked %d times, want %d", name, asked, want)
			}
		}
	}
	d := newDesk(t, no("quick"), no("see"), always(0), nil)
	if end := d.Begin(context.Background(), In{Words: "你在吗"}).End(); end.Err == nil {
		t.Error("nobody may answer, and nobody says so")
	}
}
