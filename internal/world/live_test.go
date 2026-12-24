package world

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

// The player's hand moves around the very moment of her click or drag, with
// the real driver on a private display.
func TestLiveHand(t *testing.T) {
	for name, c := range map[string]struct {
		move string
		step int // ms from one try to the next
	}{
		"click": {`{"do":"click","at":"700,600","on":""}`, 40},
		"drag":  {`{"do":"drag","at":"230,310","to":"700,620","on":""}`, 75},
	} {
		t.Run(name, func(t *testing.T) {
			l := newLab(t)
			const tries = 14
			missed, worst, acted := 0, time.Duration(0), 0
			for n := range tries {
				l.put(1300, 800)
				begun := make(chan time.Time, 1)
				w := l.world()
				w.Show = func(state string, _ int, _ string) { // the move begins: about 0.4 s until the button goes down
					if state != "step" {
						return
					}
					go func() {
						time.Sleep(time.Duration(n*c.step) * time.Millisecond)
						begun <- time.Now()
						for i := range 30 {
							l.put(1250-6*float64(i), 750-4*float64(i))
							time.Sleep(5 * time.Millisecond)
						}
					}()
				}
				ctx, end := context.WithCancel(WithTurn(t.Context(), Turn{Asked: true}))
				w.First(ctx)
				d0 := len(l.when("down"))
				r := w.computer(ctx, json.RawMessage(`{"task":"?","moves":[`+c.move+`]}`))
				took := time.Since(<-begun)
				d1 := len(l.when("down"))
				end()
				time.Sleep(200 * time.Millisecond)
				d2, up := len(l.when("down")), len(l.when("up"))
				if d1 > d0 {
					acted++
				}
				if !strings.Contains(r.Text, "对方动了鼠标") {
					missed++
					t.Logf("%d: %s", n, r.Text)
				}
				worst = max(worst, took)
				if d2 != d1 || d2 != up {
					t.Errorf("%d: %d presses after she had stopped, %d down and %d up", n, d2-d1, d2, up)
				}
			}
			t.Logf("%d tries, pressed in %d, missed the hand in %d, stopped within %v", tries, acted, missed, worst.Round(time.Millisecond))
			if missed > 0 || worst > 500*time.Millisecond || acted < tries/3 || acted == tries {
				t.Error("a hand on the mouse went unnoticed, or too late")
			}
		})
	}
}
