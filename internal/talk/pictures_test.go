package talk

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
)

// She clicks by what she sees, so a picture that is late must never pass for
// the one asked for now, and none may come after the sharing has ended.
func TestFetchNeverTakesAnOldPicture(t *testing.T) {
	var c *Conversation
	h := start(t, &fakeProviders{}, func(x *Conversation) { c = x })
	h.page.blind = true
	answer := func(id int, s string) {
		h.in <- asked(id, []byte(s))
	}
	from := 0
	wait[wire.State](t, h, &from)
	h.msg(wire.Watch{Open: true, Label: "game"})
	// What is asked below does not come the way of the page's messages, and could overtake this one.
	for open := false; !open; {
		c.within(func() { open = c.pictures.open(wire.Window) })
	}
	type got struct {
		b   []byte
		err error
	}
	ask := func(ctx context.Context) chan got {
		ch := make(chan got, 1)
		go func() { b, err := c.pictures.window(ctx, []int{1, 2, 3, 4}); ch <- got{b, err} }()
		return ch
	}
	short, giveUp := context.WithCancel(t.Context())
	ch := ask(short)
	old := wait[wire.Look](t, h, &from).ID
	giveUp()
	if g := <-ch; g.err == nil {
		t.Fatal("a picture out of nothing")
	}
	ch = ask(t.Context())
	id := wait[wire.Look](t, h, &from).ID
	answer(old, "old")
	answer(id, "new")
	if g := <-ch; g.err != nil || string(g.b) != "new" {
		t.Fatalf("got %q, %v", g.b, g.err)
	}
	ch = ask(t.Context())
	id = wait[wire.Look](t, h, &from).ID
	h.msg(wire.Watch{})
	answer(id, "after the end")
	if g := <-ch; g.err == nil {
		t.Fatalf("got %q after the sharing ended", g.b)
	}
}

// She can look at herself while no window is shared, and the end of a sharing
// does not take the mirror away.
func TestTheMirrorNeedsNoWindow(t *testing.T) {
	var c *Conversation
	h := start(t, &fakeProviders{}, func(x *Conversation) { c = x })
	from := 0
	wait[wire.State](t, h, &from)
	var looks []tool.Tool
	c.within(func() { looks = withMirror(c.world.Tools(), c.reflect) })
	ch := make(chan tool.Result, 1)
	for args, line := range map[string]string{`{"me":"{\"do\":\"wave\"}"}`: `{"do":"wave"}`, `{"me":{"do":"wave"}}`: `{"do":"wave"}`, `{"me":"{}"}`: ""} {
		go func() { ch <- looks[0].Run(t.Context(), json.RawMessage(args)) }()
		m := wait[wire.Mirror](t, h, &from)
		if m.Line != line {
			t.Errorf("%s: asked for %q", args, m.Line)
		}
		h.msg(wire.Watch{})
		h.msg(wire.Mirrored{ID: m.ID, JPEG: []byte("her"), Cannot: "转圈"})
		if r := <-ch; len(r.Pictures) != 1 || string(r.Pictures[0].JPEG) != "her" || !strings.Contains(r.Text, "转圈") {
			t.Errorf("%s: %+v", args, r)
		}
	}
}
