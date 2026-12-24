// What must not happen after a stop: a move, or a word on the page.

package world

import (
	"context"
	"image"
	"image/color"
	"strings"
	"sync"
	"testing"
	"time"

	"xiaoke/internal/act"
)

func TestStops(t *testing.T) {
	t.Parallel()
	// With the mouse: while she presses keys herself, the player's do not count.
	const many = `{"moves":[{"do":"click","at":"500,500","on":"","times":10},{"do":"click","at":"500,500","on":"","times":10}]}`
	for name, stop := range map[string]func(*desk, context.CancelFunc){
		"the hand": func(d *desk, _ context.CancelFunc) { d.mu.Lock(); d.at.X += 40; d.mu.Unlock() },
		"a key":    func(d *desk, _ context.CancelFunc) { d.press() },
		"the turn": func(_ *desk, end context.CancelFunc) { end() },
	} {
		t.Run(name+", in the middle", func(t *testing.T) {
			t.Parallel()
			d, w, ctx, end := start(t, nil)
			call(w, ctx, one)
			var at time.Time
			var n int
			time.AfterFunc(900*time.Millisecond, func() { n, at = d.count(), time.Now(); stop(d, end) })
			r := call(w, ctx, many)
			if late := time.Since(at); !r.Over || late > 500*time.Millisecond || d.count() > n+1 {
				t.Fatal(r.Text, late, n, d.count())
			}
		})
		t.Run(name+", while she thinks", func(t *testing.T) {
			t.Parallel()
			d, w, ctx, end := start(t, nil)
			call(w, ctx, one)
			n := d.count()
			stop(d, end)
			time.Sleep(50 * time.Millisecond)
			if call(w, ctx, many); d.count() != n {
				t.Fatal(d.made)
			}
		})
	}
	t.Run("the player begins to speak", func(t *testing.T) {
		t.Parallel()
		d, w, ctx, _ := start(t, nil)
		call(w, ctx, one)
		w.Hold(true)
		n := d.count()
		time.AfterFunc(700*time.Millisecond, func() { w.Hold(false) })
		begun := time.Now()
		call(w, ctx, one[:len(one)-1]+`}`)
		if time.Since(begun) < 700*time.Millisecond || d.count() != n+1 {
			t.Fatal("she went on", d.made)
		}
	})
	t.Run("the player begins to speak while she holds a key", func(t *testing.T) {
		t.Parallel()
		d, w, ctx, _ := start(t, nil)
		call(w, ctx, one)
		var spoke time.Time
		d.verdict = func(int, Target) (Verdict, error) {
			time.AfterFunc(500*time.Millisecond, func() { spoke = time.Now(); w.Hold(true) })
			return Verdict{}, nil
		}
		r := call(w, ctx, `{"moves":[{"do":"press","key":"w","on":"","ms":3000},{"do":"press","key":"up","on":""}]}`)
		if d.made[len(d.made)-1] != "hold" || time.Since(spoke) > 500*time.Millisecond || r.Over || !strings.Contains(r.Text, "松开") {
			t.Fatal(r.Text, time.Since(spoke), d.made)
		}
	})
	t.Run("the game goes on while the player speaks", func(t *testing.T) {
		t.Parallel()
		var w *World
		var mu sync.Mutex
		square := grey
		asked := 0
		var d *desk
		var ctx context.Context
		d, w, ctx, _ = start(t, func(d *desk) {
			d.screen = func(n int) image.Image { mu.Lock(); defer mu.Unlock(); return plain(square, n) }
			d.asked = func() {
				if asked++; asked == 2 { // her last look before the click
					w.Hold(true)
					mu.Lock()
					square = color.RGBA{220, 30, 30, 255}
					mu.Unlock()
					time.AfterFunc(300*time.Millisecond, func() { w.Hold(false) })
				}
			}
		})
		if r := call(w, ctx, one); d.count() != 0 {
			t.Fatal("she clicked on something else", r.Text)
		}
	})
}

// The page would go on saying that she is about to move.
func TestNothingIsShownAfterOff(t *testing.T) {
	t.Parallel()
	var mu sync.Mutex
	var states []string
	off := make(chan bool)
	d, w, ctx, _ := start(t, nil)
	w.Show = func(state string, _ int, _ string) {
		mu.Lock()
		defer mu.Unlock()
		if states = append(states, state); state == "off" {
			close(off)
		}
	}
	d.verdict = func(int, Target) (Verdict, error) { // the hand comes back while she warns
		time.Sleep(700 * time.Millisecond)
		d.mu.Lock()
		d.at = act.Point{X: 300, Y: 300}
		d.mu.Unlock()
		select {
		case <-off:
		case <-time.After(3 * time.Second):
			t.Error("the hand was not noticed")
		}
		return Verdict{}, nil
	}
	r := call(w, ctx, one)
	mu.Lock()
	defer mu.Unlock()
	if s := strings.Join(states, " "); s != "soon off" || d.count() != 0 {
		t.Fatal(s, d.made, r.Text)
	}
	t.Log(r.Text)
}
