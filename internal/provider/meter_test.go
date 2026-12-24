package provider

import (
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"
)

type book struct{ cost atomic.Value }

func (b *book) Allow(_, _ string, most float64) (func(float64, bool), error) {
	b.cost.Store(most)
	return func(cost float64, _ bool) { b.cost.Store(cost) }, nil
}

// A program that ends waits for the real cost of a request nobody needs any
// more, but not for ever.
func TestTheLastCostIsAwaited(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &book{}
		a := &Awaited{Meter: b}
		settle, _ := a.Allow("", "", 0.005)
		go func() {
			time.Sleep(2 * time.Second)
			settle(0.0001, true)
			settle(0, false) // as an answer does when it is closed
		}()
		if a.Wait(time.Second); b.cost.Load() != 0.005 {
			t.Error("settled too early")
		}
		if a.Wait(5 * time.Second); b.cost.Load() != 0.0001 {
			t.Errorf("the books say %v", b.cost.Load())
		}
	})
}
