package talk

import (
	"xiaoke/internal/talk/journal"
	"xiaoke/internal/wire"
)

// panel sends the developer's panel what is new, while the page has it open.
type panel struct {
	*hub
	from *journal.Panel // nil: there is none
	open bool
	told int // the newest event that the page has
}

// opens opens or closes the panel. A page that opens it for the first time
// has no number yet, and gets what happens from now on.
func (p *panel) opens(m wire.Debug) {
	if p.open = m.Open && p.from != nil; !p.open {
		return
	}
	if p.told = m.After; m.After < 0 {
		_, p.told = p.from.After(0)
	}
	p.show(true)
}

// show sends what is new; always, also if nothing is.
func (p *panel) show(always bool) {
	if !p.open {
		return
	}
	events, last := p.from.After(p.told)
	if p.told = last; len(events) > 0 || always {
		p.send(wire.Panel{Last: last, Events: events, Books: p.from.Books()})
	}
}
