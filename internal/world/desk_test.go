// A computer with stand-ins, for the tests of her hands. It counts what reached it.

package world

import (
	"context"
	"encoding/json"
	"image"
	"image/color"
	"image/draw"
	"sync"
	"testing"
	"time"

	"xiaoke/internal/act"
	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
	"xiaoke/internal/world/frame"
)

type desk struct {
	mu      sync.Mutex
	made    []string
	screen  func(made int) image.Image
	windows []act.Window
	at      act.Point
	key     time.Time // when a key last went down, hers or not
	things  []act.Thing
	yes     bool
	cards   []Card
	verdict func(n int, t Target) (Verdict, error)
	judged  int
	listing func() // while the system is asked for its list
	asked   func() // while it is asked for its windows
}

func (d *desk) did(s string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.made = append(d.made, s)
	return nil
}

func (d *desk) count() int { d.mu.Lock(); defer d.mu.Unlock(); return len(d.made) }

func (d *desk) Windows(context.Context) ([]act.Window, error) {
	if d.asked != nil {
		d.asked()
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.windows, nil
}

func (d *desk) Front(context.Context, act.Window) error { return nil }

func (d *desk) Look(ctx context.Context, _ act.Window) (act.Shot, error) {
	b := frame.Encode(jpegable(d.screen(d.count())))
	return act.Shot{ID: "x", W: 640, H: 480, JPEG: b}, ctx.Err()
}

func (d *desk) Press(_ context.Context, _ act.Window, k string) error {
	d.press()
	return d.did("press " + k)
}

func (d *desk) Tap(context.Context, act.Window, act.Shot, act.Point, act.Tap) error {
	return d.did("tap")
}

func (d *desk) Drag(context.Context, act.Window, act.Shot, act.Point, act.Point, time.Duration) error {
	return d.did("drag")
}

func (d *desk) Hover(context.Context, act.Window, act.Point) error { return d.did("hover") }

func (d *desk) Scroll(context.Context, act.Window, act.Shot, act.Point, string, int) error {
	return d.did("scroll")
}

func (d *desk) Type(_ context.Context, _ act.Window, s string) error {
	d.press()
	return d.did("type " + s)
}

func (d *desk) press() { d.mu.Lock(); defer d.mu.Unlock(); d.key = time.Now() }

func (d *desk) Typed() (time.Time, bool) {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.key, true
}

func (d *desk) Hold(ctx context.Context, _ act.Window, _ []string, long time.Duration) error {
	d.did("hold")
	select {
	case <-time.After(long):
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (d *desk) Things(context.Context, act.Window) ([]act.Thing, error) {
	if d.listing != nil {
		d.listing()
	}
	return d.things, nil
}

func (d *desk) Lets() bool { return true }

func (d *desk) Where(context.Context) (act.Point, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.at, nil
}

// plain is a window with a square at 0.5, 0.5 of the given colour and a mark
// in the corner that says how many moves there have been.
func plain(square color.Color, moves int) image.Image {
	m := image.NewRGBA(image.Rect(0, 0, 640, 480))
	draw.Draw(m, m.Bounds(), image.NewUniform(color.RGBA{200, 220, 200, 255}), image.Point{}, draw.Src)
	draw.Draw(m, image.Rect(270, 200, 370, 280), image.NewUniform(square), image.Point{}, draw.Src)
	draw.Draw(m, image.Rect(0, 0, 30*moves, 40), image.NewUniform(color.Black), image.Point{}, draw.Src)
	return m
}

var grey = color.RGBA{120, 120, 120, 255}

func start(t *testing.T, change func(*desk)) (*desk, *World, context.Context, context.CancelFunc) {
	d := &desk{yes: true, windows: []act.Window{{ID: 1, PID: 2, X: 100, Y: 100, W: 640, H: 480, Front: 1, Ordered: true, Seen: true}},
		screen:  func(n int) image.Image { return plain(grey, n) },
		verdict: func(int, Target) (Verdict, error) { return Verdict{}, nil }}
	if change != nil {
		change(d)
	}
	w := &World{Hands: d, Mouse: d, Shared: func() Shared { return Shared{On: true, Label: "window:1:0"} },
		Picture: func(ctx context.Context, _ *Part) ([]byte, error) {
			s, err := d.Look(ctx, act.Window{})
			return s.JPEG, err
		},
		Ask: func(_ context.Context, c Card) bool { d.cards = append(d.cards, c); return d.yes },
		Judge: func(_ context.Context, x Target) (Verdict, error) {
			d.judged++
			return d.verdict(d.judged, x)
		}}
	ctx, end := context.WithCancel(WithTurn(t.Context(), Turn{Asked: true}))
	t.Cleanup(end)
	w.First(ctx)
	return d, w, ctx, end
}

func call(w *World, ctx context.Context, args string) tool.Result {
	return w.computer(ctx, json.RawMessage(args))
}

const one = `{"task":"我帮你点中间？","moves":[{"do":"click","at":"500,500","on":""}]}`

func jpegable(m image.Image) image.Image { return m }

func sure(p float64) provider.Answer { return provider.Answer{P: p, Yes: p >= 0.3} }
