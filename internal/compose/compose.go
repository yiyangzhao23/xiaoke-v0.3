// Making one movement, round after round, until it is good or the money is over.

package compose

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"xiaoke/internal/book"
	"xiaoke/internal/provider"
)

const (
	rounds = 4               // of writing; what is written last has been practised too
	most   = 0.5             // dollars for one movement
	longer = 3 * time.Minute // for all of it
)

// Tried is what her body made of a line.
type Tried struct {
	Line json.RawMessage `json:"line"` // what was practised: a program makes one
	Text string          `json:"text"` // beat by beat, in words
	// Failed is why it could not be practised at all.
	Failed string `json:"failed"`
}

// Composer writes movements.
type Composer struct {
	Model func() string // the name of the one that writes now, "" for none
	// Most is the highest cost of one round. One that might go beyond what a
	// movement may cost does not begin.
	Most func() float64
	Ask  func(ctx context.Context, messages []any) (provider.Reply, error)
	// Language is all that a line can say.
	Language string
	Practise func(ctx context.Context, line json.RawMessage, program string) (Tried, error)
	// Shown gets every version that could be practised but the last, so that
	// she can be seen trying it. It may be nil.
	Shown func(line json.RawMessage)
	Note  func(Step) // for a person to follow; it may be nil
	// Keep gets the draft each time it has grown. It may be nil.
	Keep func(book.Draft)
}

// Step is one round.
type Step struct {
	Round   int
	Model   string
	Wrote   string
	Tried   Tried
	Cost    float64
	Took    time.Duration
	Err     error
	Content bool // it found the version before good
}

var (
	// ErrNothing means that no version could be practised.
	ErrNothing = errors.New("nothing came of it")
	// ErrNo means that it is not a movement she would do.
	ErrNo = errors.New("she does not do this")
)

// Make gives a movement for the book, or an error. has is what the book has of
// it already, or nil. It goes on where the draft was left. If the time or the
// money is over, the movement is the best there is until then: the last one
// that could be practised.
func (c *Composer) Make(ctx context.Context, d book.Draft, has *book.Page) (book.Page, error) {
	ctx, cancel := context.WithTimeout(ctx, longer)
	defer cancel()
	w := &work{Composer: c, d: d, messages: []any{say("system", writes+"\n"+c.Language), say("user", task(d, has))}}
	for _, r := range d.Rounds {
		w.messages = append(w.messages, say("assistant", r.Wrote))
		if r.Came != "" {
			w.messages = append(w.messages, say("user", r.Came))
		}
	}
	for w.round(ctx) {
	}
	switch {
	case w.no:
		return book.Page{}, ErrNo
	case w.d.Best == nil:
		return book.Page{}, errors.Join(ErrNothing, w.trouble)
	}
	if has != nil {
		w.d.Best.Name = has.Name // it is the same movement, whatever it is called now
	}
	return *w.d.Best, nil
}

// may says whether another round may begin. The player may have switched it off.
func (c *Composer) may(d book.Draft) bool {
	return d.Begun < rounds && d.Spent+c.Most() <= most && c.Model() != ""
}

func (c *Composer) keep(d book.Draft) {
	if c.Keep != nil {
		c.Keep(d)
	}
}

func (c *Composer) note(s Step) {
	if c.Note != nil {
		c.Note(s)
	}
}
