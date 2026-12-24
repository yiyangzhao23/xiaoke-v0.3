package world

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"image/jpeg"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"xiaoke/internal/tool"
)

// watcher counts what leaves the computer and what wakes her.
type watcher struct {
	*World
	sent, woken atomic.Int32
	shared      bool
	chatty      bool
	answer      func(n int) (float64, error)
	slow        time.Duration
}

func waiting(asked bool, args string, set func(*watcher)) (*watcher, tool.Result) {
	x := &watcher{shared: true, answer: func(int) (float64, error) { return 0, nil }}
	x.World = &World{Shared: func() Shared { return Shared{On: x.shared} }, Chatty: func() bool { return x.chatty },
		Event: func(e tool.Event) {
			if e.Wake {
				x.woken.Add(1)
			}
		},
		Happened: func(ctx context.Context, _ []byte, q []string) ([]bool, error) {
			n := int(x.sent.Add(1))
			if x.slow > 0 {
				time.Sleep(x.slow)
			}
			p, err := x.answer(n)
			out := make([]bool, len(q))
			for i := range out {
				out[i] = p >= 0.5
			}
			return out, err
		}}
	if set != nil {
		set(x)
	}
	return x, x.begins(asked, args)
}

func (x *watcher) begins(asked bool, args string) tool.Result {
	return x.notice(WithTurn(context.Background(), Turn{Asked: asked}), json.RawMessage(args))
}

// play is a picture every second, each of them worth a look.
func (x *watcher) play(d time.Duration) {
	for end := time.Now().Add(d); time.Now().Before(end); {
		x.Saw([]byte{1}, true)
		time.Sleep(time.Second)
	}
	synctest.Wait()
}

const forLevel = `{"for":"过了这一关吗？"}`

// Pictures may leave the computer only while she waits, and only if the
// player asked for it or has chosen 话多.
func TestNoPictureLeavesOtherwise(t *testing.T) {
	yes := func(int) (float64, error) { return 1, nil }
	atMost := func(x *watcher) { x.chatty = true }
	for name, c := range map[string]struct {
		asked bool
		args  string
		set   func(*watcher)
		then  func(*watcher)
		most  int // pictures in the 30 minutes after that
	}{
		"nobody asked":       {false, forLevel, nil, nil, 0},
		"only a time":        {true, `{"minutes":20}`, nil, nil, 0},
		"not shared":         {true, forLevel, func(x *watcher) { x.shared = false }, nil, 0},
		"the usual time":     {true, forLevel, nil, nil, 301},
		"a longer time":      {true, `{"for":"x","minutes":600}`, nil, nil, 901},
		"it has come":        {true, forLevel, func(x *watcher) { x.answer = yes }, nil, 1},
		"she ends it":        {true, forLevel, nil, func(x *watcher) { x.notice(context.Background(), []byte(`{"off":true}`)) }, 0},
		"the player ends it": {true, forLevel, nil, func(x *watcher) { x.EndWait(1) }, 0},
		"at 话多":              {false, forLevel, atMost, nil, 301},
		"话多 is left":         {false, forLevel, atMost, func(x *watcher) { x.EndOwn() }, 0},
		"not the player's":   {true, forLevel, atMost, func(x *watcher) { x.begins(false, forLevel); x.EndOwn() }, 301},
		"sharing ends":       {true, forLevel, nil, func(x *watcher) { x.Unshared() }, 0},
	} {
		t.Run(name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				x, r := waiting(c.asked, c.args, c.set)
				if c.then != nil {
					c.then(x)
				}
				x.play(30 * time.Minute)
				if int(x.sent.Load()) > c.most || c.most > 0 && int(x.sent.Load()) < min(c.most, 290) {
					t.Fatalf("%d pictures left: %s", int(x.sent.Load()), r.Text)
				}
			})
		})
	}
}

func TestSheIsWoken(t *testing.T) {
	t.Run("once, though it stays so", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			x, _ := waiting(true, `{"for":"血少于一半吗？","again":true}`, func(x *watcher) {
				x.answer = func(n int) (float64, error) { return map[bool]float64{true: 1}[n > 10 && n < 100 || n > 200], nil }
			})
			x.play(4*time.Minute + 50*time.Second)
			if int(x.woken.Load()) != 2 {
				t.Fatal(int(x.woken.Load()))
			}
			x.EndWait(0)
		})
	})
	t.Run("by what came to rest while she was looking", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			x, _ := waiting(true, forLevel, func(x *watcher) {
				x.slow = 2 * time.Second
				x.answer = func(n int) (float64, error) { return float64(n - 1), nil }
			})
			x.Saw([]byte{1}, true)
			time.Sleep(time.Second)
			x.Saw([]byte{2}, true) // and then nothing changes any more
			time.Sleep(10 * time.Second)
			if int(x.woken.Load()) != 1 {
				t.Fatal(int(x.woken.Load()), int(x.sent.Load()))
			}
		})
	})
	t.Run("not by a failure, nor after the player has ended it", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			x, _ := waiting(true, forLevel, func(x *watcher) { x.answer = func(int) (float64, error) { return 1, errors.New("no") } })
			x.play(10 * time.Second)
			x.answer, x.slow = func(int) (float64, error) { return 1, nil }, 2*time.Second
			x.Saw([]byte{1}, true)
			time.Sleep(time.Second)
			x.EndWait(1)
			time.Sleep(10 * time.Second)
			if int(x.woken.Load()) != 0 {
				t.Fatal(int(x.woken.Load()))
			}
		})
	})
	t.Run("not by a time she set herself, unless at 话多", func(t *testing.T) {
		for _, chatty := range []bool{false, true} {
			synctest.Test(t, func(t *testing.T) {
				x, _ := waiting(false, `{"minutes":10}`, func(x *watcher) { x.chatty = chatty })
				time.Sleep(11 * time.Minute)
				if (x.woken.Load() == 1) != chatty {
					t.Fatal(chatty, x.woken.Load())
				}
			})
		}
	})
	t.Run("by a health bar that falls in a still scene", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			bar := func(wide int) []byte {
				m := image.NewRGBA(image.Rect(0, 0, 800, 600))
				draw.Draw(m, m.Bounds(), image.NewUniform(color.Gray{60}), image.Point{}, draw.Src)
				draw.Draw(m, image.Rect(20, 20, 20+wide, 30), image.NewUniform(color.RGBA{210, 30, 30, 255}), image.Point{}, draw.Src)
				var b bytes.Buffer
				if err := jpeg.Encode(&b, m, nil); err != nil {
					t.Fatal(err)
				}
				return b.Bytes()
			}
			full, low := bar(120), bar(48)
			x, _ := waiting(true, forLevel, func(x *watcher) { x.answer = func(n int) (float64, error) { return float64(n - 1), nil } })
			for i := range 60 { // not one of them is new to the Watcher
				x.Saw(map[bool][]byte{true: full, false: low}[i < 30], false)
				time.Sleep(time.Second)
				synctest.Wait()
				if i == 29 && x.sent.Load() != 1 {
					t.Fatal("nothing had changed", x.sent.Load())
				}
			}
			if x.woken.Load() != 1 || x.sent.Load() != 2 {
				t.Fatal(x.woken.Load(), x.sent.Load())
			}
		})
	})
	t.Run("by the time", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			x, _ := waiting(true, `{"minutes":10}`, nil)
			time.Sleep(10*time.Minute - time.Second)
			early := int(x.woken.Load())
			time.Sleep(2 * time.Second)
			if early != 0 || int(x.woken.Load()) != 1 {
				t.Fatal(early, int(x.woken.Load()))
			}
		})
	})
}
