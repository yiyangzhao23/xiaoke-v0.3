// Talking beside a request that waits for the player's click, or beside her hands
// at work.

package mind

import (
	"context"
	"errors"
	"fmt"
)

// answerBeside talks while a request waits for the player's click, or while
// her hands are at work. If the words take it back or change it, that ends
// and this becomes a turn like any other. Agreeing in words neither starts
// nor cancels it.
func (t *Turn) answerBeside() error {
	about, now, final := Changes, waitingFor, stillAsked
	if t.hands {
		about, now, final = Halts, atWork, stillDoing
	}
	d, err := t.attend(t.in.Words, about)
	yes := err == nil && d.Answers[about].Yes
	if t.hands && err != nil && !errors.Is(context.Cause(t.ctx), errMore) {
		yes = true // nobody knows what the player wanted, so her hands stop
	}
	if yes {
		t.prev.cancel(ErrNew)
	}
	close(t.decided)
	if t.ctx.Err() != nil {
		return t.ctx.Err()
	}
	if yes || t.prev.over() {
		t.m.mu.Lock()
		t.beside, t.m.now = false, t
		t.m.mu.Unlock()
		return t.answer()
	}
	t.note(Step{Kind: "beside"})
	t.goesOn(t.quick(), "beside what her hands do or wait for")
	t.m.mu.Lock()
	last := t.prev.last
	t.m.mu.Unlock()
	if last != "" {
		last = fmt.Sprintf(now, last)
	}
	t.final = final
	return t.loop(t.quick(), t.front(last), nil)
}
