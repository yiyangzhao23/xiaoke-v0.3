// The little that we send to the system ourselves. For each system there is one
// own_*.go that does it.

package act

import (
	"time"
)

// events is the little that the driver cannot do, or not safely: it sends
// single events to the system. Each is harmless when nothing is pressed.
type events interface {
	key(name string, down bool) error
	letGo() error // of the left button
	pointer(p Point) error
	typed() (time.Time, bool) // when a key last went down
}

// hand is what sends them here, or nil.
func (d *Driver) hand() events {
	d.once.Do(func() { d.own = newOwn() })
	return d.own
}

// Typed is when a key last went down, by whomever.
func (d *Driver) Typed() (time.Time, bool) {
	if o := d.hand(); o != nil {
		return o.typed()
	}
	return time.Time{}, false
}
