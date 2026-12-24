// Which model a turn goes on with, and why. Each change is noted.

package mind

import (
	"errors"

	"xiaoke/internal/provider"
)

// quick is the quick mind for this turn.
func (t *Turn) quick() Model {
	if (t.in.Shared || t.in.Camera) && t.m.Playing.Ask != nil {
		return t.m.able(t.m.Playing)
	}
	return t.m.able(t.m.Quick)
}

// strong is the seeing mind for this turn.
func (t *Turn) strong() Model { return t.m.able(t.m.See) }

// instead is who goes on when m cannot: the quick mind once m no longer fits
// under the limit, another one when the account may not use m.
func (t *Turn) instead(m Model, err error) (Model, bool) {
	var e *provider.Error
	if !errors.As(err, &e) {
		return m, false
	}
	next, why := t.quick(), "the stronger one no longer fits under the limit"
	switch {
	case e.Kind == provider.KindBudget && !t.poor:
		t.poor = true
	case e.Kind == provider.KindModel:
		t.m.bar(m)
		next, why = t.m.able(m), "the account may not use "+m.Name()
	default:
		return m, false
	}
	if next.Name() == m.Name() {
		return m, false
	}
	t.goesOn(next, why)
	return next, true
}

// chosen notes which mind goes on, and why.
func (t *Turn) chosen(w way) {
	m, why := t.strong(), "attention: needs the window"
	switch {
	case w == quickly:
		m, why = t.quick(), "attention: neither the window nor care"
	case w == carefully:
		why = "attention: needs care"
	}
	if t.unsure {
		why = "attention gave no answer"
	}
	t.goesOn(m, why)
}

func (t *Turn) goesOn(m Model, why string) {
	t.note(Step{Kind: "chosen", Who: string(m.Place), Model: m.Name(), Text: why})
}
