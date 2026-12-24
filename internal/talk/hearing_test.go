package talk

import (
	"errors"
	"strings"
	"testing"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

func TestSegmentsGoToASRWhileSpeaking(t *testing.T) {
	t.Parallel()
	f := &fakeProviders{asrs: []string{"今天天气很好，", "我们去公园吧。", "好不好？"}, asrDelay: 30 * time.Millisecond,
		reply: []string{"好呀。\n"}}
	h := start(t, f)
	var a []byte
	a = tone(a, 1200, 0.3)
	a = tone(a, 300, 0)
	a = tone(a, 1500, 0.3)
	a = tone(a, 400, 0)
	h.msg(wire.Talk{Turn: 1, Rate: 16000})
	packets(h, 1, a)
	// Both closed segments are transcribed before the user lets go.
	deadline := time.Now().Add(2 * time.Second)
	for {
		f.mu.Lock()
		n, busy := len(f.asrLens), f.inflight
		f.mu.Unlock()
		if n == 2 && busy == 0 || time.Now().After(deadline) {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}
	packets(h, 1, tone(nil, 600, 0.3))
	h.msg(wire.Endpoint{Turn: 1})
	from := 0
	if tr := wait[wire.Transcript](t, h, &from); tr.Text != "今天天气很好，我们去公园吧，好不好？" {
		t.Fatal(tr)
	}
	h.speak(t, 1, &from)
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.asrLens) != 3 || f.maxIn != 1 {
		t.Fatal(f.asrLens, f.maxIn)
	}
	// The last request holds only the audio after the last cut.
	if f.asrLens[2] > 16*(600+400) {
		t.Fatal("last segment", f.asrLens)
	}
	h.mu.Lock()
	tr := h.traces[0]
	h.mu.Unlock()
	if tr["asrRequests"] != 3 || tr["asrTailMs"].(int) > 1000 {
		t.Fatal(tr)
	}
}

// Segments that close while a request is in flight wait, and go together
// in the next one.
func TestSegmentsQueueBehindOneRequest(t *testing.T) {
	f := &fakeProviders{asrs: []string{"一", "二", "三"}, asrDelay: 300 * time.Millisecond,
		reply: []string{"好。\n"}}
	h := start(t, f)
	var a []byte
	for k := 0; k < 3; k++ {
		a = tone(a, 1100, 0.3)
		a = tone(a, 300, 0)
	}
	h.msg(wire.Talk{Turn: 1, Rate: 16000})
	packets(h, 1, a)
	h.msg(wire.Endpoint{Turn: 1})
	from := 0
	if tr := wait[wire.Transcript](t, h, &from); tr.Text != "一二" {
		t.Fatal(tr)
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.asrLens) != 2 || f.maxIn != 1 || f.asrLens[1] < 16*2*1100 {
		t.Fatal(f.asrLens, f.maxIn)
	}
}

// A tail of silence after the last cut costs no request.
func TestSilentTailNeedsNoRequest(t *testing.T) {
	t.Parallel()
	f := &fakeProviders{asrs: []string{"你好。"}, reply: []string{"嗯。\n"}}
	h := start(t, f)
	var a []byte
	a = tone(a, 1200, 0.3)
	a = tone(a, 700, 0)
	h.msg(wire.Talk{Turn: 1, Rate: 16000})
	packets(h, 1, a)
	h.msg(wire.Endpoint{Turn: 1})
	from := 0
	if tr := wait[wire.Transcript](t, h, &from); tr.Text != "你好。" {
		t.Fatal(tr)
	}
	h.speak(t, 1, &from)
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.asrLens) != 1 {
		t.Fatal(f.asrLens)
	}
}

func TestSegmentErrorFailsTheTurn(t *testing.T) {
	f := &fakeProviders{asrErr: &provider.Error{Op: "asr", Kind: provider.KindServer, Status: 500}}
	h := start(t, f)
	var a []byte
	a = tone(a, 1200, 0.3)
	a = tone(a, 300, 0)
	h.msg(wire.Talk{Turn: 1, Rate: 16000})
	packets(h, 1, a)
	from := 0
	// The failure shows before the user lets go.
	if e := wait[wire.Error](t, h, &from); e.Why != "server" {
		t.Fatal(e)
	}
	if d := wait[wire.Done](t, h, &from); d.Reason != "error" {
		t.Fatal(d)
	}
}

func TestHandsFreeTellsThePageWhenSomebodySpeaks(t *testing.T) {
	h := start(t, &fakeProviders{}, func(c *Conversation) {
		c.Speaking = func(_ int, pcm []byte) (bool, error) {
			if pcm[0] == 9 {
				return false, errors.New("stopped")
			}
			return pcm[0] == 1, nil
		}
	})
	from := 0
	room := func(kinds ...byte) {
		for _, k := range kinds {
			h.in <- Inbound{Raw: []byte{0, 0, 0, 0, k, 0}}
		}
	}
	room(1) // nobody asked for hands-free yet
	h.msg(wire.Listen{Rate: 24000})
	room(0, 1, 1, 0)
	if m := wait[wire.Speech](t, h, &from); m.On != true {
		t.Fatal(m)
	}
	if m := wait[wire.Speech](t, h, &from); m.On != false {
		t.Fatal(m)
	}
	// A detector that breaks hands over to the page's own gate.
	room(9)
	if m := wait[wire.Speech](t, h, &from); m.Unable != true {
		t.Fatal(m)
	}
	h.msg(wire.Listen{})
	h.msg(wire.Text{Turn: 1, Text: "你好"})
	wait[wire.Transcript](t, h, &from)
}

// Speech that goes on before she has made a sound is one thing said, and
// the half is neither answered twice nor left in the history.
func TestSpeechGoesOnAfterAPause(t *testing.T) {
	t.Parallel()
	f := &fakeProviders{asr: "一句话", hold: make(chan struct{}), reply: []string{"好。\n"}}
	h := start(t, f)
	from := 0
	say := func(n int, seconds float64) {
		h.msg(wire.Talk{Turn: n, Rate: 16000, More: true})
		h.in <- raw(uint32(n), tone(nil, int(seconds*1000), 0.3))
		h.msg(wire.Endpoint{Turn: n})
	}
	say(1, 1)
	if m := wait[wire.Clause](t, h, &from); m.Turn != 1 {
		t.Fatal(m)
	}
	say(2, 0.5)
	if m := wait[wire.Transcript](t, h, &from); m.Turn != 2 || m.Whole != true {
		t.Fatal(m)
	}
	f.mu.Lock()
	last := f.asrLens[len(f.asrLens)-1]
	close(f.hold)
	f.mu.Unlock()
	if last < 16000*14/10 {
		t.Fatal("only the second half was heard: ", last)
	}
	if done := h.speak(t, 2, &from); done.Cut == true {
		t.Fatal(done)
	}
	// Later on, what follows is a new thing said.
	time.Sleep(goesOn)
	say(3, 0.5)
	if m := wait[wire.Transcript](t, h, &from); m.Turn != 3 || m.Whole == true {
		t.Fatal(m)
	}
	wait[wire.Clause](t, h, &from) // the question has gone out
	f.mu.Lock()
	defer f.mu.Unlock()
	if got := f.chats[len(f.chats)-1].messages; strings.Count(got, `"role":"user"`) != 2 {
		t.Fatal("the half that was said again is in the history: ", got)
	}
}
