package talk

import (
	"strings"
	"sync/atomic"
	"testing"

	"xiaoke/internal/wire"
)

func TestShePointsOutThatTheLimitIsNearOnce(t *testing.T) {
	var part atomic.Value
	part.Store(0.5)
	f := &fakeProviders{reply: []string{"好。\n"}}
	h := start(t, f, func(c *Conversation) { c.Spent = func() float64 { return part.Load().(float64) } })
	from := 0
	for n := 1; n <= 3; n++ {
		h.msg(wire.Text{Turn: n, Text: "你好"})
		h.speak(t, n, &from)
		if said := strings.Count(h.types(), "near"); said != min(n-1, 1) {
			t.Error("after turn", n, "said", said, "times")
		}
		part.Store(0.85)
	}
}
