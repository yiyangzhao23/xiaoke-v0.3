// Turning the older half of a long conversation into a few sentences.

package mind

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"xiaoke/internal/provider"
)

// foldAt is how long the conversation may grow, in tokens.
const foldAt = 3000

// Fold turns the older half of a long conversation into a few sentences.
// Call it while nobody talks. If it fails, everything stays as it is.
func (m *Mind) Fold(ctx context.Context) error {
	m.mu.Lock()
	if m.talk.tokens() <= foldAt {
		m.mu.Unlock()
		return nil
	}
	n := m.talk.old(func(e *entry) bool { return m.now == nil || m.now.e != e || m.now.over() })
	var b strings.Builder
	if m.talk.early != "" {
		b.WriteString("更早：" + m.talk.early + "\n")
	}
	for _, e := range m.talk.entries[:n] {
		fmt.Fprintf(&b, "对方：%s\n小可：%s\n", e.player(), e.words())
	}
	first := m.talk.entries[:n:n]
	before := m.talk.tokens()
	m.mu.Unlock()
	if n == 0 {
		return nil
	}
	begun := time.Now()
	quick := m.able(m.Quick)
	r, err := quick.Ask(ctx, "", wire([]message{{role: "system", parts: []part{{text: folding}}}, {role: "user", parts: []part{{text: b.String()}}}}, quick), nil, provider.Heard{})
	if err != nil {
		return err
	}
	text := strings.Join(strings.Fields(r.Text), " ")
	if text == "" {
		return errors.New("nothing came back to fold with")
	}
	if c := []rune(text); len(c) > 400 {
		text = string(c[:400])
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if len(m.talk.entries) < n || !slices.Equal(m.talk.entries[:n], first) {
		return errors.New("the conversation changed meanwhile")
	}
	m.talk.early, m.talk.entries = text, slices.Clone(m.talk.entries[n:])
	m.note(Step{Kind: "fold", Who: string(m.Quick.Place), Model: r.Model, Text: fmt.Sprintf("%d → %d", before, m.talk.tokens()), Took: time.Since(begun), Reply: &r})
	return nil
}
