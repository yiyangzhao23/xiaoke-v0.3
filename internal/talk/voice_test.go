package talk

import (
	"strings"
	"testing"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

func TestTTSStaysOneClauseAhead(t *testing.T) {
	f := &fakeProviders{reply: []string{"一。二。三。四。\n"}, hold: make(chan struct{})}
	h := start(t, f)
	h.msg(wire.Text{Turn: 1, Text: "数数"})
	from := 0
	time.Sleep(100 * time.Millisecond)
	f.mu.Lock()
	n := len(f.speaks)
	close(f.hold)
	f.hold = nil
	f.mu.Unlock()
	if n != 2 {
		t.Fatal("requests before playback", n)
	}
	from = 0
	if done := h.speak(t, 1, &from); done.History != "一。二。三。四。" {
		t.Fatal(done)
	}
}

// The first clause starts playing from its first samples; its length
// follows when synthesis ends, and only then can it be heard.
func TestFirstClauseStreams(t *testing.T) {
	gap := make(chan struct{})
	f := &fakeProviders{reply: []string{"你好呀。\n"}, samples: 4800, gap: gap}
	h := start(t, f)
	h.msg(wire.Text{Turn: 1, Text: "你好"})
	from := 0
	p := wait[wire.Play](t, h, &from)
	if p.Samples != -1 || p.Clause != 0 {
		t.Fatal(p)
	}
	// Presenting everything received so far does not finish the clause.
	h.msg(wire.Cursor{Turn: 1, Clause: 0, Samples: 2400})
	time.Sleep(30 * time.Millisecond)
	if strings.Contains(h.types(), "done") {
		t.Fatal(h.types())
	}
	close(gap)
	l := wait[wire.Length](t, h, &from)
	if l.Samples != 4800 {
		t.Fatal(l)
	}
	h.msg(wire.Cursor{Turn: 1, Clause: 0, Samples: 4800})
	if d := wait[wire.Done](t, h, &from); d.History != "你好呀。" {
		t.Fatal(d)
	}
	h.mu.Lock()
	ms := h.traces[0]["ms"].(map[string]int)
	h.mu.Unlock()
	if ms["play"] > ms["ttsDone"] {
		t.Fatal("played after synthesis ended", ms)
	}
}

// A cut while the clause streams keeps none of it.
func TestBargeMidStreamKeepsNothing(t *testing.T) {
	f := &fakeProviders{reply: []string{"你好呀。\n"}, samples: 4800, gap: make(chan struct{})}
	h := start(t, f)
	h.msg(wire.Text{Turn: 1, Text: "你好"})
	from := 0
	wait[wire.Play](t, h, &from)
	h.msg(wire.Cursor{Turn: 1, Clause: 0, Samples: 2400})
	h.msg(wire.Stop{Turn: 1})
	if d := wait[wire.Done](t, h, &from); d.History != "" || d.Cut != true {
		t.Fatal(d)
	}
}

// NoStream waits for whole clauses.
func TestNoStreamPlaysWholeClauses(t *testing.T) {
	f := &fakeProviders{reply: []string{"你好呀。\n"}, samples: 4800}
	h := start(t, f, func(c *Conversation) { c.NoStream = true })
	h.msg(wire.Text{Turn: 1, Text: "你好"})
	from := 0
	h.speak(t, 1, &from)
	from = 0
	if p := wait[wire.Play](t, h, &from); p.Samples != 4800 || strings.Contains(h.types(), "length") {
		t.Fatal(p, h.types())
	}
}

// The page may present every sample before the length arrives; the length
// then completes the clause by itself.
func TestLengthAfterEverySampleWasPresented(t *testing.T) {
	tail := make(chan struct{})
	f := &fakeProviders{reply: []string{"你好呀。\n"}, samples: 4800, tail: tail}
	h := start(t, f)
	h.msg(wire.Text{Turn: 1, Text: "你好"})
	from := 0
	wait[wire.Play](t, h, &from)
	h.msg(wire.Cursor{Turn: 1, Clause: 0, Samples: 4800})
	time.Sleep(30 * time.Millisecond)
	close(tail)
	wait[wire.Length](t, h, &from)
	if d := wait[wire.Done](t, h, &from); d.History != "你好呀。" {
		t.Fatal(d)
	}
}

// A single character by itself does not sound like speech.
func TestAPauseDoesNotCutOffOneCharacter(t *testing.T) {
	t.Parallel()
	x := &voice{pending: "中"} // and nothing more for a long time
	if got := x.cut(6, false); len(got) != 0 {
		t.Fatal(got)
	}
	x.pending += "间横排着三个圆圈，右边还有一个。"
	if got := x.cut(6, true); len(got) != 2 || got[0] != "中间横排着三个圆圈，" {
		t.Fatal(got)
	}
}

// When the computer's sound stands still, her turn ends all the same, and
// what she wrote counts as said: the player has read it.
func TestATurnEndsWithoutSound(t *testing.T) {
	h := start(t, &fakeProviders{reply: []string{"第一句在这里。\n", "第二句也在这里。\n", "第三句还在这里。\n"}})
	from := 0
	wait[wire.State](t, h, &from)
	h.msg(wire.Text{Turn: 1, Text: "你好"})
	wait[wire.Play](t, h, &from)
	h.msg(wire.Silent{Turn: 1})
	m := wait[wire.Done](t, h, &from)
	if m.Cut != false || !strings.Contains(m.History, "第三句") {
		t.Errorf("%v", m)
	}
}

// A voice that is refused or fails takes only the sound away. What sounds
// before the clause that failed is heard to its end.
func TestATurnGoesOnWithoutHerVoice(t *testing.T) {
	f := &fakeProviders{reply: []string{"第一句在这里。\n", "第二句也在这里。\n", "第三句还在这里。\n"}}
	f.speakErr = func(text string) error {
		if strings.HasPrefix(text, "第二句") {
			return &provider.Error{Op: "tts", Kind: provider.KindModel, Status: 403, Model: "a/voice"}
		}
		return nil
	}
	h := start(t, f)
	from := 0
	wait[wire.State](t, h, &from)
	for n := 1; n <= 2; n++ {
		h.msg(wire.Text{Turn: n, Text: "你好"})
		wait[wire.Play](t, h, &from)
		time.Sleep(100 * time.Millisecond) // the second one has failed by now
		if strings.Count(h.types(), "mute") != n-1 {
			t.Fatal("cut off: ", h.types())
		}
		h.msg(wire.Cursor{Turn: n, Clause: 0, Samples: 480})
		if m := wait[wire.Mute](t, h, &from); m.Why != "model" || m.Model != "a/voice" {
			t.Error(m)
		}
		if m := wait[wire.Done](t, h, &from); m.Cut != false || !strings.Contains(m.History, "第三句") {
			t.Error(m)
		}
	}
	// Without money there are no words either.
	f.speakErr = func(string) error { return &provider.Error{Op: "tts", Kind: provider.KindMoney, Status: 402} }
	h.msg(wire.Text{Turn: 3, Text: "你好"})
	if m := wait[wire.Done](t, h, &from); m.Reason != "error" {
		t.Error(m)
	}
}
