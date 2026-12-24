// The tool "open": a page in the player's browser.

package world

import (
	"context"
	"encoding/json"
	"net/url"
	"strings"

	"xiaoke/internal/desktop"
	"xiaoke/internal/tool"
)

func (w *World) open(ctx context.Context, args json.RawMessage) tool.Result {
	var o Open
	ignored := read(args, &o)
	no := func(text string) tool.Result { return tool.Result{Text: "没打开：" + text, Ignored: ignored} }
	t := turnOf(ctx)
	if t == nil || w.Browse == nil || w.AskOpen == nil {
		return no("这会儿不能开网页。")
	}
	if o.URL == "" {
		return no("没写网址。")
	}
	to, err := desktop.Destination(o.URL)
	if err != nil {
		return no("只能开 https 开头的公开网址。这是程序的限制。")
	}
	if !named(t.Said, to) {
		asking, cancel := context.WithTimeout(ctx, confirmTime)
		defer cancel()
		yes := w.clicksYes(func() bool { return w.AskOpen(asking, to) })
		if !yes || ctx.Err() != nil {
			r := no("对方没有在页面上点同意。")
			r.Over = true
			return r
		}
	}
	if err := w.Browse(ctx, to); err != nil {
		return no("浏览器没有反应。")
	}
	return tool.Result{Text: "交给浏览器打开了。那一页你看不见，除非对方把它给你看。", Ignored: ignored, Enough: true}
}

// named says whether the player's own words hold the whole name of the site.
// Part of a longer name does not count: "chat.com" does not name t.co.
func named(said, to string) bool {
	u, err := url.Parse(to)
	if err != nil || u.Hostname() == "" {
		return false
	}
	said, host := strings.ToLower(said), strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
	inName := func(b byte) bool { return b >= 'a' && b <= 'z' || b >= '0' && b <= '9' || b == '-' }
	for from := 0; ; {
		i := strings.Index(said[from:], host)
		if i < 0 {
			return false
		}
		i += from
		before, after := said[:i], said[i+len(host):]
		before = strings.TrimSuffix(before, "www.")
		left := before == "" || !inName(before[len(before)-1]) && before[len(before)-1] != '.'
		right := after == "" || !inName(after[0]) && !(after[0] == '.' && len(after) > 1 && inName(after[1]))
		if left && right {
			return true
		}
		from = i + 1
	}
}
