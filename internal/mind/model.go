// The models she answers with, and what happens to one that the account may not use.

package mind

import (
	"context"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
)

// Model answers in one place. Any model that takes tools fits.
type Model struct {
	Place provider.Place
	// Name is the service's name for the model that has the place now.
	Name func() string
	// Detail is how finely it looks at a picture, in the service's words. It
	// may be nil.
	Detail func(fine bool) string
	Ask    func(ctx context.Context, session string, messages []any, tools []tool.Tool, on provider.Heard) (provider.Reply, error)
}

// Live is a place in the client of the moment: the player may give it another
// model between two requests.
func Live(client func() *provider.Client, slot func(*provider.Client) provider.Slot) Model {
	now := func() provider.Slot { return slot(client()) }
	return Model{Place: now().Place,
		Name: func() string { return now().ID },
		Detail: func(fine bool) string {
			if d := now().Detail; fine {
				return d.Fine
			} else {
				return d.Coarse
			}
		},
		Ask: func(ctx context.Context, session string, messages []any, tools []tool.Tool, on provider.Heard) (provider.Reply, error) {
			c := client()
			return c.Converse(ctx, slot(c), session, messages, tools, on)
		}}
}

// askAgain is after how long a barred model is asked again: the player may
// have changed the account's settings.
const askAgain = 10 * time.Minute

// able is want, or another of her minds while the account may not use that.
func (m *Mind) able(want Model) Model {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, x := range []Model{want, m.Playing, m.Quick, m.See} {
		if x.Ask == nil {
			continue
		}
		if since, barred := m.barred[x.Name()]; !barred || time.Since(since) > askAgain {
			return x
		}
	}
	return want
}

func (m *Mind) bar(x Model) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.barred == nil {
		m.barred = map[string]time.Time{}
	}
	m.barred[x.Name()] = time.Now()
}

// Unbar lets every model be asked again, because there is another key.
func (m *Mind) Unbar() {
	m.mu.Lock()
	defer m.mu.Unlock()
	clear(m.barred)
}
