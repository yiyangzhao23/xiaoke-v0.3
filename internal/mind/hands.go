// Running the tools that a model called.

package mind

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
)

const (
	// letGo is how long a tool may take to stop.
	letGo = 500 * time.Millisecond
	// mostCalls is the cap on tools for one turn.
	mostCalls = 16
)

// use runs the tools she called, one after the other. sees: one of them shows
// something, and the seeing mind should go on.
func (t *Turn) use(calls []provider.Call) (results []tool.Result, sees bool) {
	for _, c := range calls {
		if len(c.Args) == 0 {
			c.Args = json.RawMessage("{}")
		}
		t.note(Step{Kind: "call", Who: c.Name, Text: string(c.Args)})
		begun := time.Now()
		r, shows := t.call(c)
		t.note(Step{Kind: "result", Who: c.Name, Text: report(r), Took: time.Since(begun)})
		results, sees = append(results, r), sees || shows
		if t.ctx.Err() != nil {
			return
		}
	}
	return
}

// call runs one tool, or says why not.
func (t *Turn) call(c provider.Call) (r tool.Result, shows bool) {
	i := slices.IndexFunc(t.m.tools, func(x tool.Tool) bool { return x.Name == c.Name })
	switch {
	case t.final != "":
		t.told = true
		return tool.Result{Text: t.final}, false
	case i < 0:
		var names []string
		for _, x := range t.offered() {
			names = append(names, x.Name)
		}
		return tool.Result{Text: "没有叫 " + short(c.Name, 24) + " 的工具。有：" + strings.Join(names, "、") + "。"}, false
	case !json.Valid(c.Args):
		return tool.Result{Text: badArgs}, false
	}
	x := &t.m.tools[i]
	if x.Name == moreName {
		if t.read[string(c.Args)] {
			return tool.Result{Text: "这一项刚才给过了，就在上面，没有更多。照着写就行。"}, false
		}
		if t.read == nil {
			t.read = map[string]bool{}
		}
		t.read[string(c.Args)] = true
	}
	if x.Sees {
		t.looking()
	}
	t.m.mu.Lock()
	t.last = c.Name + "，参数 " + short(string(c.Args), 300)
	t.m.mu.Unlock()
	t.calls++
	r = t.hold(x, c.Args)
	switch {
	case r.Over:
		t.final, t.told = noMore, true
	case t.calls >= mostCalls:
		t.final = tooMany
	}
	line := fmt.Sprintf(came, c.Name, report(r))
	t.did = append(t.did, line)
	t.m.mu.Lock()
	t.e.notes = append(t.e.notes, short(strings.TrimSpace(line), 160))
	t.m.mu.Unlock()
	// Without a window there is nothing to see: the same mind goes on.
	return r, x.Sees && (t.in.Shared || t.in.Camera) || len(r.Pictures) > 0
}

// hold runs a tool and does not wait for one that will not let go.
func (t *Turn) hold(x *tool.Tool, args json.RawMessage) tool.Result {
	ch := make(chan tool.Result, 1)
	go func() { ch <- x.Run(t.ctx, args) }()
	select {
	case r := <-ch:
		return r
	case <-t.ctx.Done():
	}
	select {
	case r := <-ch:
		return r
	case <-time.After(letGo):
		return tool.Result{Text: "停了，不知道做到了哪一步。"}
	}
}
