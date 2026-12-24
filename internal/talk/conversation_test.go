package talk

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

func TestSpokenTurnEndToEnd(t *testing.T) {
	f := &fakeProviders{asr: "你好小可", reply: []string{"你好呀，", "我在呢。\n"}}
	h := start(t, f)
	audioTurn(h, 1)
	from := 0
	done := h.speak(t, 1, &from)
	if done.History != "你好呀，我在呢。" || done.Cut != false {
		t.Fatal(done)
	}
	from = 0
	if tr := wait[wire.Transcript](t, h, &from); tr.Text != "你好小可" {
		t.Fatal(tr)
	}
	h.mu.Lock()
	tr := h.traces[0]
	h.mu.Unlock()
	ms := tr["ms"].(map[string]int)
	for _, stage := range []string{"endpoint", "asrRequest", "asrFinal", "llmRequest", "firstDelta", "firstClause", "ttsRequest", "ttsFirstByte", "ttsDone", "play", "firstAudible", "done"} {
		if _, ok := ms[stage]; !ok {
			t.Fatal("missing stage", stage, ms)
		}
	}
	if tr["ttsWasted"] != 0 || tr["ttsRequests"] != 1 || tr["heardChars"] != 8 {
		t.Fatal(tr)
	}
	// The trace holds no content.
	if b, _ := json.Marshal(tr); strings.Contains(string(b), "你好") || strings.Contains(string(b), "在呢") {
		t.Fatal("content in trace", string(b))
	}
	// The next turn's chat sees the heard history.
	h.msg(wire.Text{Turn: 2, Text: "再说一遍"})
	h.speak(t, 2, &from)
	f.mu.Lock()
	defer f.mu.Unlock()
	if got := f.chats[1].messages; !strings.Contains(got, "你好小可") || !strings.Contains(got, "你好呀，我在呢。") || !strings.Contains(got, "再说一遍") {
		t.Fatal(got)
	}
}

func TestBargeInKeepsHeardOnlyAndCountsWaste(t *testing.T) {
	f := &fakeProviders{reply: []string{"第一句话说完了。第二句话还没说。第三句也在等。\n"}}
	h := start(t, f)
	h.msg(wire.Text{Turn: 1, Text: "讲个故事"})
	from := 0
	wait[wire.Play](t, h, &from)
	h.msg(wire.Cursor{Turn: 1, Clause: 0, Samples: 480})
	wait[wire.Play](t, h, &from)
	h.msg(wire.Cursor{Turn: 1, Clause: 1, Samples: 100})
	// Barge in: a new spoken turn while clause 1 plays.
	f.asr = "停一下"
	f.reply = []string{"好的。\n"}
	audioTurn(h, 2)
	done := wait[wire.Done](t, h, &from)
	if done.Turn != 1 || done.History != "第一句话说完了。" || done.Cut != true || done.Reason != "barge" {
		t.Fatal(done)
	}
	h.speak(t, 2, &from)
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.traces[0]["ttsWasted"] != 2 || h.traces[0]["ttsRequests"] != 3 {
		t.Fatal(h.traces[0])
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	if got := f.chats[1].messages; !strings.Contains(got, "第一句话说完了。") || strings.Contains(got, "第二句") {
		t.Fatal("unheard text in history", got)
	}
}

func TestProviderErrorsAreShownAndTyped(t *testing.T) {
	f := &fakeProviders{asrErr: &provider.Error{Op: "asr", Kind: provider.KindAuth, Status: 401}}
	h := start(t, f)
	audioTurn(h, 1)
	from := 0
	e := wait[wire.Error](t, h, &from)
	if e.Why != "auth" || e.Op == "" {
		t.Fatal(e)
	}
	if d := wait[wire.Done](t, h, &from); d.Reason != "error" {
		t.Fatal(d)
	}
	// Too-short audio ends the turn without a provider call.
	h.msg(wire.Talk{Turn: 2, Rate: 16000})
	h.msg(wire.Endpoint{Turn: 2})
	if d := wait[wire.Done](t, h, &from); d.Reason != "empty" {
		t.Fatal(d)
	}
	// Out-of-order turns are ignored.
	h.msg(wire.Text{Turn: 7, Text: "你好"})
	time.Sleep(50 * time.Millisecond)
	if strings.Contains(h.types(), "transcript") {
		t.Fatal(h.types())
	}
}
