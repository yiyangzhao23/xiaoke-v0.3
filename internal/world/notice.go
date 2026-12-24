// The tool "notice": she begins to wait for a time, or for something to be seen.
// What becomes of a wait is in waits.go and saw.go.

package world

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strconv"
	"time"

	"xiaoke/internal/tool"
)

const (
	mostWaits   = 3
	usualWait   = 5 * time.Minute
	longestLook = 15 * time.Minute  // while pictures leave the computer
	longestTime = 120 * time.Minute // when nothing is looked at
)

// Own is where the news of a wait comes from that she began by herself. That
// of one the player asked for comes from "notice".
const Own = "notice of her own"

func (w *World) notice(ctx context.Context, args json.RawMessage) tool.Result {
	var n Notice
	ignored := read(args, &n)
	no := func(text string) tool.Result { return tool.Result{Text: "没在等：" + text, Ignored: ignored} }
	t := turnOf(ctx)
	if n.Off {
		w.EndWait(0)
		return tool.Result{Text: "都不等了。", Ignored: ignored, Enough: true}
	}
	own := t == nil || !t.Asked
	if own && (w.Chatty == nil || !w.Chatty()) {
		// docs/what-she-sees-and-does.md: only at 话多 may she begin this by herself.
		return no("对方没有叫你等。按对方选的，你不能自己开始。")
	}
	long, most := usualWait, longestTime
	if n.For != "" {
		most = longestLook
	}
	if n.Minutes > 0 {
		long = time.Duration(min(n.Minutes, 1000) * float64(time.Minute))
	}
	long = min(max(long, 3*time.Second), most)
	if n.For != "" {
		switch {
		case w.Happened == nil:
			return no("这会儿看不了。")
		case !w.Shared().On:
			return no(notShared)
		}
	}
	w.mu.Lock()
	for _, x := range slices.Clone(w.waits.all) {
		if x.For == n.For {
			own = own && x.own // what the player asked for stays the player's
			w.drop(x)
		}
	}
	if len(w.waits.all) >= mostWaits {
		w.mu.Unlock()
		return no(fmt.Sprintf("已经在等 %d 件事了，到上限了。", mostWaits))
	}
	w.waits.ids++
	x := &wait{Wait: Wait{ID: w.waits.ids, For: cut(n.For, 80), Until: time.Now().Add(long)}, own: own, again: n.Again, new: true}
	x.timer = time.AfterFunc(long, func() { w.over(x) })
	w.waits.all = append(w.waits.all, x)
	w.mu.Unlock()
	w.showWaits()
	minutes := strconv.FormatFloat(float64(int(long.Minutes()*10+0.5))/10, 'f', -1, 64)
	text := "时间到了就叫醒你：" + minutes + " 分钟以后。"
	if n.For != "" {
		text = "在等：“" + x.For + "”，最多 " + minutes + " 分钟。不是每一刻都看，一闪而过的会漏掉。"
	}
	return tool.Result{Text: text + "页面上写着，对方可以随时关掉。", Ignored: ignored, Enough: true}
}
