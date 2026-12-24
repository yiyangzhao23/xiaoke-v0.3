package world

import (
	"context"
	"encoding/json"
	"testing"
)

// A page may open without a click only when the player named that very site.
func TestOpenAsks(t *testing.T) {
	for _, c := range []struct {
		said, url    string
		asks, opened bool // opened: when the player does not click
	}{
		{"打开 bilibili.com", "https://www.bilibili.com/", false, true},
		{"去www.bilibili.com看看", "https://bilibili.com/v", false, true},
		{"打开 https://example.com/a。", "https://example.com/a", false, true},
		{"查查这关的攻略", "https://www.bing.com/search?q=x", true, false},
		{"打开 chat.com", "https://t.co/x", true, false},
		{"打开 bilibili.com", "https://bilibili.com.evil.net/", true, false},
		{"打开 evil-bilibili.com", "https://bilibili.com/", true, false},
		{"打开 bilibili.com.cn", "https://bilibili.com/", true, false},
		{"", "https://example.com/", true, false},
		{"打开 http://example.com", "http://example.com/", false, false},
		{"打开 192.168.1.1", "https://192.168.1.1/", false, false},
		{"打开 router.local", "https://router.local/", false, false},
		{"打开 file:///etc/passwd", "file:///etc/passwd", false, false},
	} {
		asked, opened := false, false
		w := &World{AskOpen: func(context.Context, string) bool { asked = true; return false },
			Browse: func(context.Context, string) error { opened = true; return nil }}
		b, _ := json.Marshal(Open{URL: c.url})
		r := w.open(WithTurn(t.Context(), Turn{Said: c.said, Asked: true}), b)
		if asked != c.asks || opened != c.opened {
			t.Errorf("%q, %s: asked %v, opened %v: %s", c.said, c.url, asked, opened, r.Text)
		}
	}
}
