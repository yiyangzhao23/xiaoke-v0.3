package world

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

// The player's keys stop her and her own do not, with the real driver and
// the system's own word on the keys.
func TestLiveKeys(t *testing.T) {
	l := newLab(t, "scenes")
	const moves = `{"task":"?","moves":[{"do":"click","at":"700,600","on":""},{"do":"type","text":"abc 你好"},{"do":"click","at":"700,600","on":""},{"do":"press","key":"left","on":"","times":3}]}`
	for _, c := range []struct {
		name string
		when int // the step at which the player presses a key, 0 for never
	}{{"never", 0}, {"never, again", 0}, {"before the first move", 1}, {"after she has typed", 3}} {
		w := l.world()
		w.Show = func(state string, step int, _ string) {
			if state == "step" && step == c.when {
				go l.player.Hold(context.Background(), l.win, []string{"w"}, 60*time.Millisecond)
			}
		}
		ctx, end := context.WithCancel(WithTurn(t.Context(), Turn{Asked: true}))
		w.First(ctx)
		r := w.computer(ctx, json.RawMessage(moves))
		end()
		if strings.Contains(r.Text, "对方按了键盘") != (c.when > 0) || r.Over != (c.when > 0) || c.when == 0 && strings.Contains(r.Text, "没做") {
			t.Errorf("%s: %s", c.name, r.Text)
		} else {
			t.Logf("%s: %s", c.name, cut(r.Text, 90))
		}
	}
}
