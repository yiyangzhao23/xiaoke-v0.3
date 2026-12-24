package talk

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"xiaoke/internal/provider"
	"xiaoke/internal/talk/journal"
	"xiaoke/internal/wire"
)

// A record has every turn once, with what she wrote as she wrote it, also when
// the player broke it off, and only this user can read it.
func TestRecord(t *testing.T) {
	dir := t.TempDir()
	r, err := journal.New(dir, map[string]any{"build": "b"})
	if err != nil {
		t.Fatal(err)
	}
	body := `{"right":{"fingers":"V"},"paper":"<text>二</text>"}`
	f := &fakeProviders{asr: "跟我比个二。", reply: []string{body + "\n来，", "比个二。\n"},
		calls: []provider.Call{{ID: "1", Name: "look", Args: json.RawMessage(`{"part":"x"}`)}}}
	h := start(t, f, func(c *Conversation) { c.Record = r })
	from := 0
	if m := wait[wire.Recording](t, h, &from); m.Where != r.Path {
		t.Error("the page was told", m)
	}
	audioTurn(h, 1)
	h.speak(t, 1, &from)
	h.msg(wire.Mark{Turn: 1, Text: "只看到一个手指"})
	h.msg(wire.Watch{Open: true, Label: "window:1:0"})
	h.msg(wire.Text{Turn: 2, Text: "你看这个"})
	wait[wire.Play](t, h, &from)
	h.msg(wire.Pose{Now: "举着二", Cannot: "不会跳"})
	h.msg(wire.Stop{Turn: 2})
	wait[wire.Done](t, h, &from)
	h.cancel()
	<-h.done

	for path, want := range map[string]os.FileMode{r.Path: 0o600, filepath.Dir(r.Path): 0o700} {
		if i, err := os.Stat(path); err != nil || i.Mode().Perm() != want {
			t.Error(path, i.Mode(), err)
		}
	}
	b, _ := os.ReadFile(r.Path)
	turns := map[int]string{}
	mark := ""
	for _, l := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		var x struct {
			Kind, Text string
			Turn       int
		}
		if json.Unmarshal([]byte(l), &x) != nil {
			t.Fatal("not a line of JSON: ", l)
		}
		switch x.Kind {
		case "turn":
			if turns[x.Turn] != "" {
				t.Error("twice: ", l)
			}
			turns[x.Turn] = l
		case "mark":
			mark = x.Text
		}
	}
	if len(turns) != 2 || mark != "只看到一个手指" {
		t.Fatal(string(b))
	}
	written, _ := json.Marshal(body + "\n来，比个二。\n")
	raw := strings.NewReplacer(`\u003c`, "<", `\u003e`, ">").Replace(string(written))
	for n, want := range map[int][]string{
		1: {`"said":"跟我比个二。"`, raw, `"cut":false`, `"kind":"chosen"`},
		2: {`"said":"你看这个"`, raw, `"cut":true`, `"name":"look"`, "举着二", "不会跳", `"about":"needs"`},
	} {
		for _, w := range want {
			if !strings.Contains(turns[n], w) {
				t.Errorf("turn %d has no %s: %s", n, w, turns[n])
			}
		}
	}
	if strings.Contains(string(b), "image_url") || strings.Contains(string(b), "/9j/") {
		t.Error("there is a picture in it")
	}
}
