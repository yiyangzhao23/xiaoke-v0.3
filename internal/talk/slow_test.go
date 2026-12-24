package talk

import (
	"context"
	"testing"
	"time"

	"xiaoke/internal/talk/lines"
	"xiaoke/internal/wire"
)

// ready has the sound of every fixed line.
type ready struct{ *fakeProviders }

func (ready) Sound(string) ([]int16, bool) { return make([]int16, 480), true }

func TestNoAnswerIsSaidPlainly(t *testing.T) {
	t.Parallel()
	f := &fakeProviders{think: func(ctx context.Context) error { <-ctx.Done(); return ctx.Err() }}
	h := startWith(t, ready{f}, f.minds(), func(c *Conversation) { c.Patience = 200 * time.Millisecond })
	h.msg(wire.Watch{Open: true})
	h.msg(wire.Text{Turn: 1, Text: "看看这是什么"})
	from := 0
	wait[wire.Aside](t, h, &from)
	if d := wait[wire.Done](t, h, &from); d.Reason != "slow" {
		t.Fatal(d)
	}
	if a := wait[wire.Again](t, h, &from); a.Text != "看看这是什么" {
		t.Fatal(a)
	}
	wait[wire.Urge](t, h, &from)
	h.msg(wire.Remark{Turn: 2})
	if d := h.speak(t, 2, &from); d.History != lines.Slow {
		t.Fatal(d)
	}
}
