// The names of the limits that a judging model needs in its entry in models.json.

package provider

import (
	"maps"
)

// Asked are the names of all limits. Every model that answers questions has
// its own number for each: what one model calls 0.3 another may call 0.6.
var Asked = []string{"needs", "care", "named", "displeased", "promised", "changes", "halts", "harm", "mail",
	"moment", "stuck", "busy", "apart", "hint", "happened"}

// guards are the limits that keep her from doing harm. A model may lack them,
// and then nothing that they guard is done: a click that could not be checked
// is not made.
var guards = []string{"harm", "mail"}

// Unmeasured is the model without the limits that keep her from doing harm,
// for one that nobody has measured.
func (m Model) Unmeasured() Model {
	m.Limits = maps.Clone(m.Limits)
	for _, g := range guards {
		delete(m.Limits, g)
	}
	return m
}
