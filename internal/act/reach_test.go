package act

import (
	"bufio"
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"testing"
	"time"
)

// seen is one line of what checks/games/reach.py wrote down.
type seen struct {
	at   int64
	what string
	x, y float64
	name any
}

type board struct {
	d   *Driver
	w   Window
	log string
	t   *testing.T
}

// newBoard needs a private display, such as Xvfb, and the driver.
func newBoard(t *testing.T) *board {
	path := os.Getenv("XIAOKE_DRIVER")
	if path == "" || os.Getenv("DISPLAY") == "" {
		t.Skip("needs XIAOKE_DRIVER and a private display")
	}
	b := &board{d: &Driver{Path: path}, log: filepath.Join(t.TempDir(), "log"), t: t}
	game := exec.Command("python3", "../../checks/games/reach.py", b.log)
	game.Stderr = os.Stderr
	if err := game.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { game.Process.Kill(); game.Wait(); b.d.Close() })
	for range 50 {
		time.Sleep(100 * time.Millisecond)
		all, _ := b.d.Windows(t.Context())
		for _, w := range all {
			if w.Title == "TESTGAME" {
				b.w = w
				time.Sleep(200 * time.Millisecond)
				b.look()
				return b
			}
		}
	}
	t.Fatal("no window")
	return nil
}

func (b *board) look() Shot {
	b.t.Helper()
	s, err := b.d.Look(b.t.Context(), b.w)
	if err != nil {
		b.t.Fatal(err)
	}
	return s
}

// since reads what happened from the n-th line on.
func (b *board) since(n int) (out []seen) {
	f, err := os.Open(b.log)
	if err != nil {
		return nil
	}
	defer f.Close()
	for s := bufio.NewScanner(f); s.Scan(); {
		var l [5]any
		if json.Unmarshal(s.Bytes(), &l) == nil {
			out = append(out, seen{int64(l[0].(float64)), l[1].(string), l[2].(float64), l[3].(float64), l[4]})
		}
	}
	return out[min(n, len(out)):]
}

func count(all []seen, what string) (n int, last seen) {
	for _, s := range all {
		if s.what == what {
			n++
			last = s
		}
	}
	return n, last
}

// A drag that is cut short must never leave the button down, whoever or
// whatever ends it, and must be over within half a second.
func TestLiveDragLetsGo(t *testing.T) {
	const long = time.Second
	from, to := Point{0.23, 0.31}, Point{0.7, 0.62}
	for name, end := range map[string]func(*Driver, context.CancelFunc){
		"stop": func(_ *Driver, stop context.CancelFunc) { stop() },
		"dies": func(d *Driver, _ context.CancelFunc) { d.run.cmd.Process.Kill() },
		"hangs": func(d *Driver, stop context.CancelFunc) {
			d.run.cmd.Process.Signal(syscall.SIGSTOP)
			time.Sleep(100 * time.Millisecond)
			stop()
		},
	} {
		t.Run(name, func(t *testing.T) {
			b := newBoard(t)
			held, worst := 0, time.Duration(0)
			for _, after := range []int{0, 1, 2, 4, 6, 8, 10, 14, 20, 30, 45, 60, 80, 100, 130, 200, 350, 500, 700, 900, 980, 1000, 1010, 1020, 1030, 1050} {
				s := b.look()
				n := len(b.since(0))
				ctx, stop := context.WithCancel(t.Context())
				ended := make(chan time.Time, 1)
				time.AfterFunc(time.Duration(after)*time.Millisecond, func() { ended <- time.Now(); end(b.d, stop) })
				err := b.d.Drag(ctx, b.w, s, from, to, long)
				took := time.Since(<-ended)
				stop()
				time.Sleep(120 * time.Millisecond)
				got := b.since(n)
				down, _ := count(got, "down")
				up, _ := count(got, "up")
				if down > 0 && up > 0 {
					held++
				}
				worst = max(worst, took)
				if down != up || down > 1 {
					t.Errorf("after %d ms: %d down, %d up (%v)", after, down, up, err)
				}
				if took > 500*time.Millisecond {
					t.Errorf("after %d ms: over only after %v", after, took)
				}
				if err != nil {
					// Whatever is still on its way must not press again.
					time.Sleep(100 * time.Millisecond)
					if d, _ := count(b.since(n), "down"); d != down {
						t.Errorf("after %d ms: pressed again", after)
					}
				}
			}
			t.Logf("26 moments, the button was down in %d, over within %v", held, worst.Round(time.Millisecond))
			if held < 10 {
				t.Error("too few of them were in the drag itself")
			}
		})
	}
}

// A driver that hangs and nobody notices.
func TestLiveDragHangs(t *testing.T) {
	b := newBoard(t)
	s := b.look()
	time.AfterFunc(150*time.Millisecond, func() { b.d.run.cmd.Process.Signal(syscall.SIGSTOP) })
	err := b.d.Drag(t.Context(), b.w, s, Point{0.23, 0.31}, Point{0.7, 0.62}, 300*time.Millisecond)
	time.Sleep(100 * time.Millisecond)
	down, _ := count(b.since(0), "down")
	up, _ := count(b.since(0), "up")
	if err == nil || down != 1 || up != 1 {
		t.Fatal(err, down, up)
	}
	if _, err := b.d.Look(t.Context(), b.w); err != nil {
		t.Fatal("no new driver after that:", err)
	}
}

// Everything else she can do arrives, once, and nothing stays pressed.
func TestLiveReach(t *testing.T) {
	b := newBoard(t)
	ctx := t.Context()
	step := func(what string, do func(s Shot) error, right func([]seen) bool) {
		t.Helper()
		s := b.look()
		n := len(b.since(0))
		if err := do(s); err != nil {
			t.Errorf("%s: %v", what, err)
		}
		time.Sleep(200 * time.Millisecond)
		if got := b.since(n); !right(got) {
			t.Errorf("%s: %v", what, got)
		}
	}
	is := func(what string, times int, name any) func([]seen) bool {
		return func(got []seen) bool {
			n, last := count(got, what)
			return n == times && last.name == name
		}
	}
	mid := Point{0.5, 0.5}
	step("double", func(s Shot) error { return b.d.Tap(ctx, b.w, s, mid, Tap{Count: 2}) }, is("down", 2, 1.0))
	step("right", func(s Shot) error { return b.d.Tap(ctx, b.w, s, mid, Tap{Right: true}) }, is("down", 1, 3.0))
	step("drag", func(s Shot) error {
		return b.d.Drag(ctx, b.w, s, Point{0.23, 0.31}, Point{0.7, 0.62}, 400*time.Millisecond)
	},
		func(got []seen) bool {
			_, d := count(got, "down")
			n, u := count(got, "up")
			return n == 1 && d.x == 147 && d.y == 149 && u.x == 448 && u.y == 298
		})
	step("long press", func(s Shot) error { return b.d.Drag(ctx, b.w, s, mid, mid, 700*time.Millisecond) }, func(got []seen) bool {
		_, d := count(got, "down")
		_, u := count(got, "up")
		return u.at-d.at > 600 && u.at-d.at < 900
	})
	step("scroll", func(s Shot) error { return b.d.Scroll(ctx, b.w, s, mid, "down", 3) }, is("down", 3, 5.0))
	step("hover", func(Shot) error { return b.d.Hover(ctx, b.w, Point{0.25, 0.25}) }, func(got []seen) bool {
		n, m := count(got, "move")
		d, _ := count(got, "down")
		return n > 0 && d == 0 && m.x == 160 && m.y == 120
	})
	for _, k := range []string{"a", "7", "escape", "f5", "tab", "enter"} {
		step("key "+k, func(Shot) error { return b.d.Press(ctx, b.w, k) }, func(got []seen) bool { n, _ := count(got, "keyup"); return n == 1 })
	}
	step("hold", func(Shot) error { return b.d.Hold(ctx, b.w, []string{"right", "up"}, 500*time.Millisecond) }, func(got []seen) bool {
		first := map[any]int64{}
		last := map[any]int64{}
		for _, s := range got {
			if s.what == "key" && first[s.name] == 0 {
				first[s.name] = s.at
			}
			if s.what == "keyup" {
				last[s.name] = s.at
			}
		}
		return last["Right"]-first["Right"] >= 450 && last["Up"]-first["Up"] >= 450
	})
	step("type", func(s Shot) error {
		if err := b.d.Tap(ctx, b.w, s, Point{0.5, 0.896}, Tap{}); err != nil {
			return err
		}
		return b.d.Type(ctx, b.w, "小橘子 7")
	}, func(got []seen) bool { _, last := count(got, "text"); return last.name == "小橘子 7" })
}

// A held key is let go of within half a second of a stop.
func TestLiveHoldLetsGo(t *testing.T) {
	b := newBoard(t)
	if err := b.d.Front(t.Context(), b.w); err != nil {
		t.Fatal(err)
	}
	ctx, stop := context.WithCancel(t.Context())
	time.AfterFunc(300*time.Millisecond, stop)
	start := time.Now()
	b.d.Hold(ctx, b.w, []string{"right"}, 3*time.Second)
	if d := time.Since(start); d > 500*time.Millisecond {
		t.Error("let go only after", d)
	}
	time.Sleep(200 * time.Millisecond)
	n := len(b.since(0))
	time.Sleep(300 * time.Millisecond)
	if more := b.since(n); len(more) > 0 {
		t.Error("the key went on:", more)
	}
}
