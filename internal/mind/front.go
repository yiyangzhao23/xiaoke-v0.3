// What a request begins with: the page, the conversation, how things are now.

package mind

import (
	"strings"

	"xiaoke/internal/tool"
)

// front is everything a request begins with: page, conversation, and now.
func (t *Turn) front(extra string) []message {
	t.m.mu.Lock()
	defer t.m.mu.Unlock()
	if t.m.talk.tokens() > 2*foldAt { // nobody found the time to fold it
		n := t.m.talk.old(func(e *entry) bool { return e != t.e })
		t.m.talk.entries = append([]*entry(nil), t.m.talk.entries[n:]...)
	}
	now := nowAlone
	if t.in.Shared {
		now = nowShared
	}
	if t.in.Camera {
		now += onCamera
	} else {
		now += offCamera
	}
	if t.in.Body != "" {
		now += "你的身体：" + t.in.Body + "。"
	}
	now = "（程序：现在，" + strings.TrimSpace(now+t.in.Now+strings.Join(t.news, "")+extra) + "）\n"
	messages := []message{{role: "system", parts: []part{{text: t.m.page}}}}
	messages = append(messages, t.m.talk.before(t.e)...)
	return append(messages, message{role: "user", parts: []part{{text: now + t.e.said}}})
}

// pictures are parts of a message, with the rules before the first.
func (t *Turn) pictures(list []tool.Picture) []part {
	var out []part
	for i := range list {
		p := list[i]
		if !t.ruled {
			t.ruled = true
			out = append(out, part{text: pictured})
		}
		out = append(out, part{text: "（" + p.What + "）"}, part{picture: &p})
	}
	return out
}

// report is what a result says, with what was not understood.
func report(r tool.Result) string {
	s := r.Text
	if len(r.Ignored) > 0 {
		s += "没看懂：" + strings.Join(r.Ignored, "、") + "。"
	}
	if s == "" {
		s = "做完了，没有别的可说。"
	}
	return s
}
