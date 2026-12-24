package talk

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"xiaoke/internal/act"
	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
	"xiaoke/internal/world"
)

// table is a screen with the shared window and a pointer that rests.
type table struct {
	act.Reach // whatever is not below must not be used
	mu        sync.Mutex
	moves     int
}

func (b *table) count() int { b.mu.Lock(); defer b.mu.Unlock(); return b.moves }
func (b *table) Windows(context.Context) ([]act.Window, error) {
	return []act.Window{{ID: 7, PID: 1, W: 320, H: 180, Seen: true, Ordered: true}}, nil
}
func (b *table) Front(context.Context, act.Window) error { return nil }
func (b *table) Look(context.Context, act.Window) (act.Shot, error) {
	return act.Shot{ID: "s", W: 320, H: 180, JPEG: shot(90)}, nil
}
func (b *table) Tap(context.Context, act.Window, act.Shot, act.Point, act.Tap) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.moves++
	return nil
}
func (b *table) Things(context.Context, act.Window) ([]act.Thing, error) { return nil, nil }
func (b *table) Lets() bool                                              { return true }
func (b *table) Where(context.Context) (act.Point, error)                { return act.Point{}, nil }

// helping: the seeing mind clicks the lamp and then says that it is lit.
func helping(t *testing.T, more ...func(*Conversation)) (*harness, *table) {
	b := &table{}
	f := &fakeProviders{reply: []string{"灯亮了。\n"}, calls: []provider.Call{{ID: "1", Name: "computer",
		Args: json.RawMessage(`{"task":"点亮那盏灯？","moves":[{"do":"click","at":"500,500","on":""}]}`)}}}
	h := start(t, f, func(c *Conversation) {
		c.Hands, c.Mouse = b, b
		c.Target = func(context.Context, world.Target) (world.Verdict, error) { return world.Verdict{}, nil }
		for _, f := range more {
			f(c)
		}
	})
	h.msg(wire.Watch{Open: true, Label: "window:7:0"})
	return h, b
}

func (h *harness) act(t *testing.T, state wire.Acting, from *int) wire.Act {
	t.Helper()
	for {
		if m := wait[wire.Act](t, h, from); m.State == state {
			return m
		}
	}
}

// Nothing but the click on the request that is shown moves the mouse, and it
// counts once. What she says afterwards still reaches the player.
func TestOnlyTheClickStartsHer(t *testing.T) {
	t.Parallel()
	h, b := helping(t)
	h.msg(wire.Text{Turn: 1, Text: "点亮那盏灯"})
	from := 0
	id := h.act(t, "confirm", &from).ID
	wait[wire.Done](t, h, new(int))
	h.msg(wire.ActYes{ID: id + 1}) // some other request
	h.msg(wire.Text{Turn: 2, Text: "好，来吧"})
	h.speak(t, 2, new(int)) // she answers, and the request stays
	time.Sleep(time.Second)
	if b.count() != 0 {
		t.Fatal("she moved without the click")
	}
	h.msg(wire.ActYes{ID: id})
	h.msg(wire.ActYes{ID: id}) // a double click
	h.act(t, "off", &from)
	wait[wire.Urge](t, h, &from)
	h.msg(wire.Remark{Turn: 3})
	if d := h.speak(t, 3, &from); d.History != "灯亮了。" || b.count() != 1 {
		t.Fatal(d, b.count())
	}
	h.msg(wire.ActYes{ID: id}) // and once more, afterwards
	time.Sleep(time.Second)
	if b.count() != 1 {
		t.Fatal("one click started her twice")
	}
}

func TestNoLongerWatchingEndsTheRequest(t *testing.T) {
	t.Parallel()
	h, b := helping(t)
	h.msg(wire.Text{Turn: 1, Text: "点亮那盏灯"})
	from := 0
	id := h.act(t, "confirm", &from).ID
	h.msg(wire.Watch{})
	h.msg(wire.Watch{Open: true, Label: "window:7:0"}) // perhaps another game
	h.msg(wire.ActYes{ID: id})
	time.Sleep(2 * time.Second)
	if b.count() != 0 {
		t.Fatal("she acted on a window that was shared before")
	}
}

// While the player speaks she makes no move. A cough or a cheer lets her go
// on. Being told to stop ends it, and so do the button and words that could
// not be recognised. The page says at once that she has stopped.
func TestSpeechHoldsHerAndWordsStopHer(t *testing.T) {
	t.Parallel()
	for _, how := range []string{"words", "button", "cough", "cheer", "unheard"} {
		t.Run(how, func(t *testing.T) {
			t.Parallel()
			h, b := helping(t)
			h.f.asr = "停。"
			if how == "cheer" {
				h.f.asr = "加油。"
			}
			if how == "unheard" {
				h.f.asrErr = errors.New("no answer")
			}
			on := how == "cough" || how == "cheer"
			h.msg(wire.Text{Turn: 1, Text: "点亮那盏灯"})
			from := 0
			id := h.act(t, "confirm", &from).ID
			wait[wire.Done](t, h, new(int))
			h.msg(wire.ActYes{ID: id})
			h.act(t, "soon", &from)
			h.msg(wire.Talk{Turn: 2, Rate: 16000})
			time.Sleep(2500 * time.Millisecond) // long past the first step
			if b.count() != 0 {
				t.Fatal("she went on while the player was talking")
			}
			switch how {
			case "words", "cheer", "unheard":
				h.in <- Inbound{Raw: tone([]byte{2, 0, 0, 0}, 1000, 0.3)}
			case "button":
				h.msg(wire.ActStop{})
			}
			h.msg(wire.Endpoint{Turn: 2})
			if m := h.act(t, "off", &from); (m.Say == world.Halted) == on {
				t.Errorf("the page was told %v", m)
			}
			time.Sleep(1500 * time.Millisecond)
			if n := b.count(); n != 0 && !on || n != 1 && on {
				t.Fatal("moves:", n)
			}
			if how == "words" && strings.Count(h.types(), "transcript") != 2 {
				t.Fatal(h.types())
			}
		})
	}
}

func TestTheWholeAnswerIsOfferedAfterAHint(t *testing.T) {
	t.Parallel()
	for _, k := range []struct {
		say     string
		hint    bool
		err     error
		offered bool
	}{
		{"看看这里怎么过？", true, nil, true},
		{"看看那是什么？", false, nil, false},
		{"看看这里怎么过？", false, context.DeadlineExceeded, true},
		{"谢谢", true, nil, false}, // she did not look
	} {
		h := start(t, &fakeProviders{reply: []string{"左边有灯。\n"}}, func(c *Conversation) {
			c.Hinted = func(context.Context, string, string) (bool, error) { return k.hint, k.err }
		})
		h.msg(wire.Watch{Open: true})
		h.msg(wire.Text{Turn: 1, Text: k.say})
		h.speak(t, 1, new(int))
		time.Sleep(100 * time.Millisecond)
		if strings.Contains(h.types(), "hint") != k.offered {
			t.Error(k, h.types())
		}
	}
}

// What she waited for comes while a request is shown. It must not end the
// request, and is told once that is over.
func TestAnEventDoesNotEndARequest(t *testing.T) {
	t.Parallel()
	var c *Conversation
	h, b := helping(t, func(x *Conversation) { c = x })
	from := 0
	wait[wire.State](t, h, &from)
	h.msg(wire.Text{Turn: 1, Text: "点亮那盏灯"})
	id := h.act(t, "confirm", &from).ID
	wait[wire.Done](t, h, new(int))
	c.world.Event(tool.Event{Text: "时间到了。", Wake: true})
	time.Sleep(1200 * time.Millisecond)
	if strings.Contains(h.types(), "urge") {
		t.Fatal("she wants to speak while the request waits")
	}
	h.msg(wire.ActYes{ID: id})
	h.act(t, "off", &from)
	for n := 2; n <= 3; n++ {
		wait[wire.Urge](t, h, &from)
		h.msg(wire.Remark{Turn: n})
		h.speak(t, n, &from)
	}
	h.f.mu.Lock()
	defer h.f.mu.Unlock()
	if last := h.f.chats[len(h.f.chats)-1]; b.count() != 1 || !strings.Contains(last.messages, "时间到了") {
		t.Fatal(b.count(), last.messages)
	}
}

// Her page on another computer: she sees the window, and there is nothing to
// move a mouse with.
func TestWithoutHandsSheSaysSo(t *testing.T) {
	t.Parallel()
	h, b := helping(t, func(c *Conversation) { c.Hands, c.Mouse = nil, nil })
	from := 0
	wait[wire.State](t, h, &from)
	h.msg(wire.Text{Turn: 1, Text: "点亮那盏灯"})
	h.speak(t, 1, &from)
	h.f.mu.Lock()
	defer h.f.mu.Unlock()
	if last := h.f.chats[len(h.f.chats)-1]; b.count() != 0 || !strings.Contains(last.messages, "动不了") {
		t.Fatal(b.count(), last.messages)
	}
}

func TestTheSystemIsAskedOnlyAfterThePlayerAgreed(t *testing.T) {
	var asked atomic.Int32
	h, b := helping(t, func(c *Conversation) {
		c.Permit = func(ask bool) bool {
			if ask {
				asked.Add(1)
			}
			return asked.Load() > 0
		}
	})
	h.msg(wire.Text{Turn: 1, Text: "点亮那盏灯"})
	from := 0
	h.act(t, "permit", &from)
	if asked.Load() != 0 {
		t.Fatal("asked before the player agreed")
	}
	h.msg(wire.ActPermit{})
	h.act(t, "confirm", &from)
	if asked.Load() != 1 || b.count() != 0 {
		t.Error("a permission is not yet a click", asked.Load(), b.count())
	}
}
