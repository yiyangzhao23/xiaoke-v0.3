package talk

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	"xiaoke/internal/companion"
	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
	"xiaoke/internal/world"
)

// The player has left 话多: what was under way for it comes to nothing, at
// whichever step it is.
func TestLeavingChattyDropsWhatWasUnderWay(t *testing.T) {
	t.Parallel()
	verdict := companion.Verdict{Moment: provider.Answer{P: 0.99, Yes: true}}
	for name, leave := range map[string]func(h *harness, judge chan bool, from *int){
		"while it is judged": func(h *harness, judge chan bool, from *int) {
			<-judge
			h.msg(wire.Level{Level: "quiet"})
			judge <- true
		},
		"before the page gives leave": func(h *harness, judge chan bool, from *int) {
			<-judge
			judge <- true
			wait[wire.Urge](t, h, from)
			h.msg(wire.Level{Level: "quiet"})
		},
		"while the picture is on its way": func(h *harness, judge chan bool, from *int) {
			<-judge
			judge <- true
			wait[wire.Urge](t, h, from)
			h.msg(wire.Remark{Turn: 1})
			h.msg(wire.Level{Level: "quiet"})
		},
	} {
		t.Run(name, func(t *testing.T) {
			f, judge := &fakeProviders{reply: []string{"门开啦。\n"}}, make(chan bool)
			h := startWith(t, f, f.minds(), func(c *Conversation) {
				c.Judge = func(context.Context, []byte, []byte, []byte, companion.Facts) (companion.Verdict, error) {
					judge <- true
					<-judge
					return verdict, nil
				}
			})
			h.msg(wire.Level{Level: "chatty"})
			h.msg(wire.Watch{Open: true})
			from := 0
			change(func(kind uint32, v uint8) {
				h.in <- raw(kind, shot(v))
			})
			leave(h, judge, &from)
			time.Sleep(100 * time.Millisecond) // an urge would come now
			h.msg(wire.Remark{Turn: 1})
			if done := wait[wire.Done](t, h, &from); done.History != "" {
				t.Error(done)
			}
			f.mu.Lock()
			defer f.mu.Unlock()
			if len(f.chats) != 0 {
				t.Error("pictures went out:", f.chats[0].pictures)
			}
		})
	}
}

// What she waits for by herself ends with 话多, and so does the news of it that
// she has not told yet.
func TestLeavingChattyEndsHerOwnWaits(t *testing.T) {
	t.Parallel()
	f := &fakeProviders{}
	var c *Conversation
	h := startWith(t, f, f.minds(), func(x *Conversation) {
		c = x
		c.Happened = func(_ context.Context, _ []byte, q []string) ([]bool, error) { return make([]bool, len(q)), nil }
	})
	h.msg(wire.Level{Level: "chatty"})
	h.msg(wire.Watch{Open: true})
	from := 0
	begins := func(asked bool, what string) {
		for _, x := range c.world.Tools() {
			if x.Name == "notice" {
				x.Run(world.WithTurn(t.Context(), world.Turn{Asked: asked}), json.RawMessage(`{"for":"`+what+`"}`))
			}
		}
	}
	wait[wire.State](t, h, &from)
	for level := (companion.Level{}); !level.Remarks; {
		c.within(func() { level = c.remarks.level })
	}
	for on := false; !on; {
		c.within(func() { on = c.window.on })
	}
	begins(true, "赢了")
	begins(false, "下雨了")
	waits := func() []wire.Wait { return wait[wire.Waits](t, h, &from).Waits }
	for len(waits()) < 2 {
	}
	c.within(func() { c.waiting.news = []tool.Event{{From: world.Own}, {From: "notice"}} })
	h.msg(wire.Level{Level: "normal"})
	if all := waits(); len(all) != 1 || all[0].For != "赢了" {
		t.Error(all)
	}
	var left []tool.Event
	c.within(func() { left = c.waiting.news })
	if len(left) != 1 || left[0].From != "notice" {
		t.Error(left)
	}
}
