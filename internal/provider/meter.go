// Who allows a request before it is sent, and is told what it cost.
// The books themselves are in internal/spend.

package provider

import (
	"errors"
	"sync"
	"sync/atomic"
	"time"
)

// Meter is asked before every paid request and told afterwards what it cost.
type Meter interface {
	// Allow reserves the most the request can cost, or refuses it with
	// ErrBudget. The returned function settles it once; known is false when
	// the service did not say what the request cost.
	Allow(purpose, model string, most float64) (settle func(cost float64, known bool), err error)
}

// ErrBudget is what a Meter answers when the player's own limit is reached.
var ErrBudget = errors.New("spending limit reached")

// Awaited is a meter that knows which requests have not told their cost yet.
// She lets a request run on when she no longer needs its answer, and a program
// that ended meanwhile would leave its highest cost on the books.
type Awaited struct {
	Meter
	open atomic.Int32
}

// Allow is the Meter's own, and counts the request until it is settled.
func (a *Awaited) Allow(purpose, model string, most float64) (func(float64, bool), error) {
	settle, err := a.Meter.Allow(purpose, model, most)
	if err != nil {
		return nil, err
	}
	a.open.Add(1)
	var once sync.Once
	return func(cost float64, known bool) {
		once.Do(func() {
			settle(cost, known)
			a.open.Add(-1)
		})
	}, nil
}

// Wait gives the last requests this long to tell what they cost.
func (a *Awaited) Wait(most time.Duration) {
	for end := time.Now().Add(most); a.open.Load() > 0 && time.Now().Before(end); {
		time.Sleep(20 * time.Millisecond)
	}
}
