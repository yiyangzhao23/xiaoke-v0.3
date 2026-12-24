// The way of a turn from what began it to who answers.
// The choice between her two minds is in choose.go.

package mind

import (
	"context"
	"fmt"
	"slices"
	"time"

	"xiaoke/internal/tool"
)

func (t *Turn) run() {
	defer close(t.done)
	defer t.cancel(nil)
	t.note(Step{Kind: "start", Text: t.e.said})
	err := t.answer()
	if t.ctx.Err() != nil {
		err = context.Cause(t.ctx)
	}
	t.end = End{Silent: t.spoken() == "", Err: err}
	t.note(Step{Kind: "end", Err: err, Took: time.Since(t.begun)})
}

func (t *Turn) answer() error {
	if t.beside {
		return t.answerBeside()
	}
	if t.prev != nil {
		// What its tools still did belongs into what she reads now.
		select {
		case <-t.prev.done:
		case <-time.After(letGo + 200*time.Millisecond):
		}
	}
	base := t.front("")
	e := t.in.Event
	if t.in.Camera && t.m.Still != nil && (t.in.Words != "" || e != nil && e.From == "camera") {
		last := &base[len(base)-1]
		if pic := t.m.Still(t.ctx, e != nil); pic != nil {
			last.parts = append(last.parts, part{text: "\n" + faced}, part{picture: &tool.Picture{JPEG: pic}})
		} else {
			last.parts = append(last.parts, part{text: noFace})
		}
	}
	if e != nil && len(e.Pictures) > 0 {
		last := &base[len(base)-1]
		last.parts = append(last.parts, t.pictures(e.Pictures)...)
		t.goesOn(t.strong(), "an event with pictures")
		return t.loop(t.strong(), base, nil)
	}
	if t.in.Words == "" {
		t.goesOn(t.quick(), "an event")
		return t.loop(t.quick(), base, nil)
	}
	return t.choose(base)
}

// see starts the seeing mind with a picture.
func (t *Turn) see(base []message) error {
	t.looking()
	if t.m.Glance != nil {
		begun := time.Now()
		r := t.m.Glance(t.ctx)
		t.note(Step{Kind: "result", Who: "glance", Text: report(r), Took: time.Since(begun)})
		// The quick mind may still be reading base.
		base = slices.Clone(base)
		last := &base[len(base)-1]
		last.parts = append(slices.Clone(last.parts), part{text: "\n" + fmt.Sprintf(glanced, report(r))})
		last.parts = append(last.parts, t.pictures(r.Pictures)...)
	}
	return t.loop(t.strong(), base, nil)
}
