// The beginning of a turn, and what becomes of the one before it.

package mind

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"xiaoke/internal/tool"
)

// In is why a turn begins: the player's words, or something that happened.
type In struct {
	Words  string
	Event  *tool.Event
	Shared bool   // a window is shared, and it can be seen
	Camera bool   // the player's camera is on
	Now    string // what else has changed: what the program counted
	Body   string // how her body is now, in words
	// Did is the movement of her own that these words may be about: one she
	// has learnt and just done, or works on. "" for none.
	Did string
}

// Begin starts a turn. The one before is stopped, unless it waits for the
// player's click or her hands are at work: then she talks beside it, and only
// words that take it back or change it end it. Before calling Begin, say with
// Keep how much of the turn before was heard.
func (m *Mind) Begin(ctx context.Context, in In) *Turn {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.turns++
	t := &Turn{ID: m.turns, m: m, in: in, begun: time.Now(), done: make(chan struct{}), decided: make(chan struct{}), e: &entry{said: in.Words, heard: All}}
	if in.Event != nil {
		t.e.said = strings.TrimSpace("（程序：" + in.Event.Text + "）\n" + in.Words)
	}
	t.ctx, t.cancel = context.WithCancelCause(ctx)
	t.news, m.news = m.news, nil
	t.early, m.early = m.early, nil
	if m.now != nil && !m.now.over() {
		t.prev = m.now
		t.beside = (m.waiting || m.acting) && in.Event == nil
		t.hands = !m.waiting
	}
	if m.side != nil {
		m.side.cancel(ErrNew)
	}
	if t.beside {
		m.side = t
	} else {
		close(t.decided)
		if t.prev != nil {
			t.prev.cancel(ErrNew)
		}
		m.now = t
	}
	m.talk.entries = append(m.talk.entries, t.e)
	go t.run()
	return t
}

// Why a turn ended early.
var (
	ErrNew  = errors.New("something new came")
	ErrStop = errors.New("stopped")
	errMore = fmt.Errorf("%w: the player goes on speaking", ErrStop)
)
