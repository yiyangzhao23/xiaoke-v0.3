// What the tools remember of one turn: the pictures she got, the player's yes,
// and why nothing more is done.

package world

import (
	"context"

	"xiaoke/internal/act"
)

// Turn is what the tools have to know about one turn.
type Turn struct {
	Said  string // the player's own words
	Asked bool   // the player began it
	Woken bool   // what woke her has to do with the window

	pics  []pic
	count int // of pictures
	list  []act.Thing
	job   *job
	calls int
	over  string // why nothing more is done in this turn, or ""
}

// pic is a picture that she got in this turn.
type pic struct {
	name string
	jpeg []byte
	part *Part
	old  bool // from some seconds ago
}

type turnKey struct{}

// WithTurn begins a turn. Its context is done when the turn ends, for
// whatever reason; the player's yes ends with it.
func WithTurn(ctx context.Context, t Turn) context.Context {
	return context.WithValue(ctx, turnKey{}, &t)
}

// sees says whether she may look at the window in this turn. The page promises
// (page/src/texts/sees.ts) that no picture of it goes out otherwise, so whatever takes
// one asks here.
func (t *Turn) sees() bool { return t.Asked || t.Woken }

// turnOf is the turn that ctx belongs to, or nil.
func turnOf(ctx context.Context) *Turn {
	t, _ := ctx.Value(turnKey{}).(*Turn)
	return t
}

// give names a picture. Points may refer to the last two of a turn: older
// ones are no longer in the request.
func (t *Turn) give(p pic) pic {
	p.name = string(rune('A' + t.count%26))
	t.count++
	if t.pics = append(t.pics, p); len(t.pics) > 2 {
		t.pics = t.pics[1:]
	}
	return p
}
