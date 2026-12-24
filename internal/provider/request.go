// The record of one paid request, told once it is over and its amount is known.

package provider

import (
	"sync"
	"sync/atomic"
	"time"
)

// Basis is how the cost of a request is known.
type Basis string

const (
	Told    Basis = "told"    // the service said it
	Counted Basis = "counted" // by the characters: the service does not say it
	AtMost  Basis = "most"    // it never said it: what it can have cost at most
)

// Request is one paid request with the amount that went into the books.
type Request struct {
	Number          int // from 1, since the program began
	Place           Place
	Model           string
	Began           time.Time
	Took            time.Duration // until its answer was whole, or given up
	In, Cached, Out int           // tokens; Cached are those of In charged as repeated
	Cost            float64
	Basis           Basis
	Failed          Kind // "" when an answer came
}

var requests atomic.Int64

// bill follows a request until it is over and its amount is in the books.
type bill struct {
	Request
	mu          sync.Mutex
	most        float64
	settle      func(float64, bool)
	tell        func(Request)
	paid, ended bool
}

func newBill(slot Slot, settle func(float64, bool), tell func(Request)) *bill {
	return &bill{Request: Request{Number: int(requests.Add(1)), Place: slot.Place, Model: slot.ID, Began: time.Now(), Basis: Told},
		most: slot.Most, settle: settle, tell: tell}
}

// books settles the request, as a Meter wants it.
func (b *bill) books(cost float64, known bool) {
	b.settle(cost, known)
	b.change(func() {
		if b.paid {
			return
		}
		if b.paid, b.Cost = true, cost; !known {
			b.Cost, b.Basis = b.most, AtMost
		}
	})
}

func (b *bill) took(u *usage) {
	b.change(func() { b.In, b.Cached, b.Out = u.In, u.Details.Cached, u.Out })
}

func (b *bill) counted() { b.change(func() { b.Basis = Counted }) }

func (b *bill) ends(why Kind) {
	b.change(func() {
		if !b.ended {
			b.ended, b.Took, b.Failed = true, time.Since(b.Began), why
		}
	})
}

// change tells of the request once, when it is over and paid.
func (b *bill) change(f func()) {
	b.mu.Lock()
	before := b.paid && b.ended
	f()
	now, r := b.paid && b.ended, b.Request
	b.mu.Unlock()
	if now && !before && b.tell != nil {
		b.tell(r)
	}
}
