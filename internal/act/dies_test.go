package act

import (
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"syscall"
	"testing"
	"time"
)

// TestMain also plays the program that dies: it is this test, started again.
func TestMain(m *testing.M) {
	if what := os.Getenv("XIAOKE_DIES"); what != "" {
		var w Window
		if err := json.Unmarshal([]byte(os.Getenv("XIAOKE_WINDOW")), &w); err != nil {
			panic(err)
		}
		d := &Driver{Path: os.Getenv("XIAOKE_DRIVER")}
		os.Exit(dies(d, w, what))
	}
	os.Exit(m.Run())
}

func dies(d *Driver, w Window, what string) int {
	ctx := context.Background()
	s, err := d.Look(ctx, w)
	if err != nil {
		return 3
	}
	if d.Front(ctx, w) != nil {
		return 4
	}
	os.Stdout.WriteString("now\n")
	if what == "hold" {
		err = d.Hold(ctx, w, []string{"right"}, 3*time.Second)
	} else {
		err = d.Drag(ctx, w, s, Point{0.23, 0.31}, Point{0.7, 0.62}, 3*time.Second)
	}
	if err != nil {
		return 5
	}
	return 0
}

// The program itself dies while something is pressed: killed, or its
// Terminal window closed, which ends the driver with it.
func TestLiveProgramDies(t *testing.T) {
	for _, c := range []struct {
		name, what string
		all        bool
		sig        syscall.Signal
	}{
		{"killed in a drag", "drag", false, syscall.SIGKILL},
		{"terminal closed in a drag", "drag", true, syscall.SIGHUP},
		{"everything killed in a drag", "drag", true, syscall.SIGKILL},
		{"killed with a key held", "hold", false, syscall.SIGKILL},
		{"terminal closed with a key held", "hold", true, syscall.SIGHUP},
	} {
		t.Run(c.name, func(t *testing.T) {
			b := newBoard(t)
			b.d.Close()
			place, _ := json.Marshal(b.w)
			p := exec.Command(os.Args[0])
			p.Env = append(os.Environ(), "XIAOKE_DIES="+c.what, "XIAOKE_WINDOW="+string(place))
			p.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
			out, err := p.StdoutPipe()
			if err != nil {
				t.Fatal(err)
			}
			if err := p.Start(); err != nil {
				t.Fatal(err)
			}
			if _, err := out.Read(make([]byte, 4)); err != nil {
				t.Fatal("it never began: ", err)
			}
			time.Sleep(700 * time.Millisecond)
			down, up := "down", "up"
			if c.what == "hold" {
				down, up = "key", "keyup"
			}
			// A held key repeats, as pairs of up and down: only a rest tells.
			held := func() bool {
				d, u := 0, 0
				for i, e := range b.since(0) {
					if e.what == down {
						d = i + 1
					} else if e.what == up {
						u = i + 1
					}
				}
				return d > u
			}
			if !held() {
				t.Error("nothing was pressed when it died")
			}
			pid := p.Process.Pid
			if c.all {
				pid = -pid
			}
			if err := syscall.Kill(pid, c.sig); err != nil {
				t.Fatal(err)
			}
			died := time.Now()
			p.Wait()
			time.Sleep(500 * time.Millisecond)
			if held() {
				t.Error("still pressed half a second later")
			}
			n := len(b.since(0))
			time.Sleep(3 * time.Second) // longer than the drag would have gone on
			if held() {
				t.Error("still pressed at the end")
			}
			if more := len(b.since(n)); more > 0 {
				t.Errorf("%d more events after it had let go", more)
			}
			for _, e := range b.since(0) {
				if e.what == up && e.at >= died.UnixMilli() {
					t.Logf("let go %d ms after it died", e.at-died.UnixMilli())
				}
			}
		})
	}
}
