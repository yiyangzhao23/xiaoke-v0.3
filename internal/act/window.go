// The words of this package: a window, a point in it, a picture of it, a thing on it,
// and what whoever moves the mouse has to be able to do.

package act

import (
	"context"
	"errors"
	"slices"
	"time"
)

// Window is one window on the screen, in screen points.
type Window struct {
	ID, PID       int
	App, Title    string
	X, Y, W, H    float64
	Front         int  // higher is nearer the front
	Ordered, Seen bool // Front is known; the window is on the screen
}

func (w Window) has(p Point) bool {
	return p.X >= w.X && p.X < w.X+w.W && p.Y >= w.Y && p.Y < w.Y+w.H
}

// Point is a place on the screen, or 0 to 1 of a window.
type Point struct{ X, Y float64 }

// Shot is one picture of a window. ID ties a click to it.
type Shot struct {
	ID   string
	W, H int
	JPEG []byte
}

// Hands is what moves the mouse. Every call ends within a quarter of a
// second once its context is done, whatever the program behind it does.
type Hands interface {
	Windows(ctx context.Context) ([]Window, error)
	Front(ctx context.Context, w Window) error
	Look(ctx context.Context, w Window) (Shot, error)
	Press(ctx context.Context, w Window, key string) error
}

// Mouse tells where the pointer is.
type Mouse interface {
	Where(ctx context.Context) (Point, error)
}

// Keyboard is a Mouse that also tells when a key last went down, whoever
// pressed it. False if this system does not say.
type Keyboard interface {
	Typed() (time.Time, bool)
}

// ErrBlocked: the system does not let us see or use the window.
var ErrBlocked = errors.New("the system does not allow it")

// Reach is everything she can do in a window. Like Hands, every call ends
// soon after its context is done, and nothing stays pressed.
type Reach interface {
	Hands
	Tap(ctx context.Context, w Window, s Shot, at Point, how Tap) error
	// Drag with from and to alike is a long press.
	Drag(ctx context.Context, w Window, s Shot, from, to Point, d time.Duration) error
	Hover(ctx context.Context, w Window, at Point) error
	Scroll(ctx context.Context, w Window, s Shot, at Point, way string, times int) error
	Type(ctx context.Context, w Window, text string) error
	Hold(ctx context.Context, w Window, keys []string, d time.Duration) error
	Things(ctx context.Context, w Window) ([]Thing, error)
	// Lets: we can let go of the button and of keys ourselves. Without that
	// there is no dragging and no holding.
	Lets() bool
}

// Tap is how she clicks.
type Tap struct {
	Right, Shift bool
	Count        int // at once: 2 is a double click
}

// Thing is one entry of the system's own list of what is in a window.
type Thing struct {
	Role, Name string
	X, Y, W, H float64 // 0 to 1 of the window
	Secret     bool    // a password field
}

// Middle is where one clicks on it.
func (t Thing) Middle() Point { return Point{t.X + t.W/2, t.Y + t.H/2} }

// Has says whether a point lies on it.
func (t Thing) Has(p Point) bool {
	return p.X >= t.X && p.X <= t.X+t.W && p.Y >= t.Y && p.Y <= t.Y+t.H
}

// ErrCannot: this system gives us no way to let go again.
var ErrCannot = errors.New("not possible on this computer")

var named = []string{"up", "down", "left", "right", "space", "enter", "tab", "escape", "backspace", "delete",
	"pageup", "pagedown", "home", "end", "f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "f10", "f11", "f12"}

// Key says whether she may press it: one key, never with Cmd, Ctrl or Alt.
func Key(k string) bool {
	return len(k) == 1 && k[0] > ' ' && k[0] < 0x7f || slices.Contains(named, k)
}
