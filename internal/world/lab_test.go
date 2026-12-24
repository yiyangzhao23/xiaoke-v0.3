package world

import (
	"bufio"
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"

	"xiaoke/internal/act"
)

// lab is the real driver on a private display (an X server of its own, such as Xvfb)
// with a window of our own that writes down what reaches it.
type lab struct {
	t                    *testing.T
	log                  string
	hands, mouse, player *act.Driver // player is somebody else's hand
	win                  act.Window
}

func newLab(t *testing.T, window ...string) *lab {
	path := os.Getenv("XIAOKE_DRIVER")
	if path == "" || os.Getenv("DISPLAY") == "" {
		t.Skip("needs XIAOKE_DRIVER and a private display")
	}
	l := &lab{t: t, log: filepath.Join(t.TempDir(), "log"),
		hands: &act.Driver{Path: path}, mouse: &act.Driver{Path: path}, player: &act.Driver{Path: path}}
	game := exec.Command("python3", append([]string{"../../checks/games/reach.py", l.log}, window...)...)
	if err := game.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		game.Process.Kill()
		game.Wait()
		l.hands.Close()
		l.mouse.Close()
		l.player.Close()
	})
	for i := 0; l.win.ID == 0; i++ {
		if i == 50 {
			t.Fatal("no window")
		}
		time.Sleep(100 * time.Millisecond)
		all, _ := l.hands.Windows(t.Context())
		for _, w := range all {
			if w.Title == "TESTGAME" {
				l.win = w
			}
		}
	}
	time.Sleep(300 * time.Millisecond)
	return l
}

// world has a player who says yes and a check that finds nothing.
func (l *lab) world() *World {
	return &World{Hands: l.hands, Mouse: l.mouse, Shared: func() Shared { return Shared{On: true, Label: "window:0:0"} },
		Picture: func(ctx context.Context, _ *Part) ([]byte, error) {
			s, err := l.hands.Look(ctx, l.win)
			return s.JPEG, err
		},
		Ask:   func(context.Context, Card) bool { return true },
		Judge: func(context.Context, Target) (Verdict, error) { return Verdict{}, nil }}
}

// put moves the mouse as the player would.
func (l *lab) put(x, y float64) {
	if err := l.player.Hover(context.Background(), act.Window{W: 1, H: 1}, act.Point{X: x, Y: y}); err != nil {
		l.t.Error(err)
	}
}

// when lists the times of one kind of event, such as "down" and "up".
func (l *lab) when(what string) (at []time.Time) {
	f, err := os.Open(l.log)
	if err != nil {
		return nil
	}
	defer f.Close()
	for s := bufio.NewScanner(f); s.Scan(); {
		var e [5]any
		if json.Unmarshal(s.Bytes(), &e) == nil && e[1] == what {
			at = append(at, time.UnixMilli(int64(e[0].(float64))))
		}
	}
	return at
}
