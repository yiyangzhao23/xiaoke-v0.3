package world

import (
	"context"
	"encoding/json"
	"testing"
	"time"
)

// How long her hands take, from the player's yes on, with the real driver on
// a private display. The check of the target is a stand-in that takes as long
// as the real one did. What must hold however quick she gets: a full second
// between "我要动了" and the first move.
func TestLiveSeconds(t *testing.T) {
	l := newLab(t, "scenes")
	const click = `{"do":"click","at":"700,600","on":""}`
	for _, c := range []struct{ name, moves string }{
		{"one click", click},
		{"three clicks", click + "," + click + "," + click},
	} {
		for range 3 {
			var yes, soon time.Time
			checks := 0
			w := l.world()
			w.Ask = func(context.Context, Card) bool {
				l.put(1300, 800) // the player's own click
				yes = time.Now()
				return true
			}
			w.Show = func(state string, _ int, _ string) {
				if state == "soon" {
					soon = time.Now()
				}
			}
			w.Judge = func(ctx context.Context, _ Target) (Verdict, error) {
				checks++
				select {
				case <-time.After(1200 * time.Millisecond):
				case <-ctx.Done():
				}
				return Verdict{}, ctx.Err()
			}
			ctx, end := context.WithCancel(WithTurn(t.Context(), Turn{Asked: true}))
			w.First(ctx)
			before := len(l.when("down"))
			r := w.computer(ctx, json.RawMessage(`{"task":"?","moves":[`+c.moves+`]}`))
			done := time.Now()
			end()
			time.Sleep(100 * time.Millisecond)
			all := l.when("down")[before:]
			if len(all) == 0 {
				t.Fatal(c.name, ": no click: ", r.Text)
			}
			t.Logf("%-12s from the yes: first click %.2f s, last click %.2f s, result %.2f s; %d clicks, %d checks", c.name,
				all[0].Sub(yes).Seconds(), all[len(all)-1].Sub(yes).Seconds(), done.Sub(yes).Seconds(), len(all), checks)
			if d := all[0].Sub(soon); d < warning-10*time.Millisecond {
				t.Error("only ", d, " between the warning and the first move")
			}
		}
	}
}
