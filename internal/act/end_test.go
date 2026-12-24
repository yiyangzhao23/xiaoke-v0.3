package act

import (
	"context"
	"testing"
)

type only struct {
	Hands
	windows []Window
}

func (o only) Windows(context.Context) ([]Window, error) { return o.windows, nil }

// The driver would click on the desktop or on another window, though it says
// that it does not. Only this check keeps her in the player's window.
func TestMine(t *testing.T) {
	game := Window{ID: 1, PID: 9, X: 100, Y: 100, W: 640, H: 360, Seen: true, Ordered: true, Front: 1}
	changed := func(f func(*Window)) Window { w := game; f(&w); return w }
	over := Window{ID: 2, PID: 5, X: 300, Y: 200, W: 300, H: 200, Seen: true, Ordered: true, Front: 7}
	under, beside, unknown := over, over, over
	under.Front, beside.X, unknown.Ordered = 0, 500, false
	mid := Point{0.5, 0.5}
	for name, c := range map[string]struct {
		now []Window
		at  []Point
		ok  bool
	}{
		"as it was":             {[]Window{game}, []Point{mid}, true},
		"moved":                 {[]Window{changed(func(w *Window) { w.X = 700 })}, []Point{mid}, true},
		"something behind it":   {[]Window{under, game}, []Point{mid}, true},
		"something beside":      {[]Window{game, beside}, []Point{mid}, true},
		"gone":                  {nil, []Point{mid}, false},
		"another program":       {[]Window{changed(func(w *Window) { w.PID = 10 })}, []Point{mid}, false},
		"resized":               {[]Window{changed(func(w *Window) { w.W = 500 })}, []Point{mid}, false},
		"hidden":                {[]Window{changed(func(w *Window) { w.Seen = false })}, []Point{mid}, false},
		"covered":               {[]Window{game, over}, []Point{mid}, false},
		"covered, order unsaid": {[]Window{game, unknown}, []Point{mid}, false},
		"the end of a drag":     {[]Window{game, beside}, []Point{mid, {0.8, 0.5}}, false},
		"outside":               {[]Window{game}, []Point{{1.2, 0.5}}, false},
	} {
		if _, ok := Mine(t.Context(), only{windows: c.now}, game, c.at...); ok != c.ok {
			t.Errorf("%s: %v", name, ok)
		}
	}
}
