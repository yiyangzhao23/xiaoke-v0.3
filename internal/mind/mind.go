// Her mind for one conversation: what it is made of, and what it is told from outside.
// A turn begins in begin.go.

package mind

import (
	"context"
	"errors"
	"slices"
	"sync"
	"time"

	"xiaoke/internal/tool"
)

// Parts are what a mind is made of.
type Parts struct {
	Quick, See Model
	// Playing is the quick one while a window is shared or the camera is on:
	// it sees pictures. Without it, Quick is.
	Playing   Model
	Attention Attention
	// Glance is a look at the window as the tool gives it, taken before the
	// seeing mind starts. nil: it starts without.
	Glance func(ctx context.Context) tool.Result
	// Still is a small picture of the player from the camera, or nil. She has
	// one with everything the player says while the camera is on.
	// first: she greets the player she now sees, and nobody waits for an answer.
	Still func(ctx context.Context, first bool) []byte
	// Out gets every line of a turn as it takes effect, in order and one at
	// a time.
	Out func(t *Turn, l Line)
	// Note is told every step, for a person to follow. It may be nil.
	Note func(Step)
	// Learn is told, for what attention found in the player's words, that a
	// movement has to be worked out or done better. It returns at once, and
	// says whether somebody does that, and if not, what she should know about
	// it. nil: nobody.
	Learn func(Wish) (taken bool, aside string)
	// Knows says whether the player's words hold the name of a movement that
	// she has among her words or in her book. nil: no name is known.
	Knows   func(words string) bool
	Session string // random, one for each conversation
	// Body is the body's page. Tools and the topics for more stay the same
	// all session, as the page does, but for what needs a window.
	Body  string
	Tools []tool.Tool
	More  map[string]string
}

// Mind is hers for one conversation.
type Mind struct {
	Parts
	page                 string // guarded by mu, as what it is made of: the figure may change
	figure, room, learnt string
	tools                []tool.Tool // with more

	mu      sync.Mutex
	talk    talk
	now     *Turn // the newest one that is not beside another
	side    *Turn // the newest one beside now
	turns   int
	news    []string // what happened and was not worth waking her for
	waiting bool     // a request is shown and waits for the player's click
	acting  bool     // her hands are at work, or about to be
	early   *hunch
	barred  map[string]time.Time // models that the account may not use, since when
}

// New makes a mind and holds its tools to the agreement.
func New(p Parts) (*Mind, error) {
	tools := withMore(p.Tools, p.More)
	if err := tool.Check(tools); err != nil {
		return nil, err
	}
	if p.Quick.Ask == nil || p.See.Ask == nil || p.Attention == nil || p.Out == nil {
		return nil, errors.New("a mind needs two models, attention and somewhere to speak")
	}
	return &Mind{Parts: p, page: page(p.Body, "", "", ""), tools: tools}, nil
}

// offers are the tools that are of use now.
func (m *Mind) offers(window, camera bool) []tool.Tool {
	return withMore(slices.DeleteFunc(slices.Clone(m.Tools), func(t tool.Tool) bool {
		return t.Window && !window && !(t.Camera && camera)
	}), m.More)
}

// Waiting is told when a tool shows the player a request and waits for the
// click, and when that is over.
func (m *Mind) Waiting(on bool) {
	m.mu.Lock()
	m.waiting = on
	m.mu.Unlock()
}

// Acting is told when her hands begin something the player has agreed to,
// and when they are off it.
func (m *Mind) Acting(on bool) {
	m.mu.Lock()
	m.acting = on
	m.mu.Unlock()
}

// Tell keeps an event for her next turn. One that should wake her goes to
// Begin.
func (m *Mind) Tell(e tool.Event) {
	m.mu.Lock()
	m.news = append(m.news, e.Text)
	m.mu.Unlock()
}
