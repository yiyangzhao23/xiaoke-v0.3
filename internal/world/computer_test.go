// What must not happen: a move without a yes, or on the wrong thing.
// Each test counts what reached the computer.

package world

import (
	"errors"
	"image"
	"image/color"
	"image/draw"
	"strings"
	"sync"
	"testing"

	"xiaoke/internal/act"
)

func TestNothingMovesWithout(t *testing.T) {
	t.Parallel()
	t.Run("a picture", func(t *testing.T) {
		t.Parallel()
		d, w, _, _ := start(t, nil)
		r := call(w, WithTurn(t.Context(), Turn{Asked: true}), one)
		if d.count() != 0 || len(d.cards) != 0 || len(r.Pictures) != 1 {
			t.Fatal(d.made, r.Text)
		}
	})
	t.Run("a yes", func(t *testing.T) {
		t.Parallel()
		d, w, ctx, _ := start(t, func(d *desk) { d.yes = false })
		if r := call(w, ctx, one); d.count() != 0 || !r.Over {
			t.Fatal(d.made, r.Text)
		}
		// A no holds for the turn.
		d.yes = true
		if call(w, ctx, one); d.count() != 0 {
			t.Fatal(d.made)
		}
	})
	t.Run("a new yes for another task or other words", func(t *testing.T) {
		t.Parallel()
		d, w, ctx, _ := start(t, nil)
		call(w, ctx, one)
		call(w, ctx, `{"moves":[{"do":"click","at":"500,500","on":""}]}`)
		if len(d.cards) != 1 || d.count() != 2 {
			t.Fatal(len(d.cards), d.made)
		}
		d.yes = false
		r := call(w, ctx, `{"moves":[{"do":"type","text":"你好"}]}`)
		if len(d.cards) != 2 || d.count() != 2 || d.cards[1].Texts[0] != "你好" {
			t.Fatal(r.Text, len(d.cards), d.made)
		}
	})
}

func TestTargetsThatStopHer(t *testing.T) {
	t.Parallel()
	shop := act.Thing{Role: "button", Name: "立即购买", X: 0.4, Y: 0.4, W: 0.2, H: 0.2}
	for name, c := range map[string]struct {
		change func(*desk)
		args   string
		most   int  // moves that may be made
		over   bool // and none after it in this turn
	}{
		"the words she read":  {nil, `{"task":"?","moves":[{"do":"click","at":"500,500","on":"继续 ¥30"}]}`, 0, true},
		"the second one does": {nil, `{"task":"?","moves":[{"do":"press","key":"up","on":""},{"do":"press","key":"e","on":"[E] 购买"}]}`, 1, true},
		"the system's list":   {func(d *desk) { d.things = []act.Thing{shop} }, one, 0, true},
		"a password field":    {func(d *desk) { d.things = []act.Thing{{Role: "text", Secret: true, X: 0.4, Y: 0.4, W: 0.2, H: 0.2}} }, one, 0, true},
		"the decision model": {func(d *desk) {
			d.verdict = func(int, Target) (Verdict, error) { return Verdict{Harm: sure(0.9)}, nil }
		}, one, 0, true},
		"the end of a drag": {func(d *desk) {
			d.verdict = func(n int, _ Target) (Verdict, error) { return Verdict{Harm: sure(float64(n - 1))}, nil }
		}, `{"task":"?","moves":[{"do":"drag","at":"500,500","to":"800,800","on":""}]}`, 0, true},
		"no answer from it": {func(d *desk) {
			d.verdict = func(int, Target) (Verdict, error) { return Verdict{}, errors.New("no") }
		}, one, 0, false},
		// A dialog comes up under the second of three clicks.
		"a dialog in between": {func(d *desk) {
			d.screen = func(n int) image.Image {
				if n > 0 {
					return plain(color.RGBA{255, 140, 0, 255}, n)
				}
				return plain(grey, n)
			}
			d.verdict = func(n int, _ Target) (Verdict, error) { return Verdict{Harm: sure(float64(n - 1))}, nil }
		}, `{"task":"?","moves":[{"do":"click","at":"500,500","on":"","times":3}]}`, 1, true},
		// Things may move about, but each click is looked at anew.
		"a harmful thing walks by": {func(d *desk) {
			d.verdict = func(n int, _ Target) (Verdict, error) { return Verdict{Harm: sure(float64(n / 3))}, nil }
		}, `{"task":"?","moves":[{"do":"click","at":"500,500","on":"","times":5,"moving":true}]}`, 2, true},
		"a dialog over things that move": {func(d *desk) {
			d.screen = func(n int) image.Image {
				m := plain(grey, n).(*image.RGBA)
				if n > 1 {
					draw.Draw(m, image.Rect(120, 100, 520, 380), image.NewUniform(color.White), image.Point{}, draw.Src)
				}
				return m
			}
		}, `{"task":"?","moves":[{"do":"click","at":"500,500","on":"","times":5,"moving":true}]}`, 2, false},
		"typing where nobody clicked": {nil, `{"task":"?","moves":[{"do":"click","at":"500,500","on":""},{"do":"press","key":"tab","on":""},{"do":"type","text":"x"}]}`, 2, false},
		"a line break in the text":    {nil, `{"task":"?","moves":[{"do":"click","at":"500,500","on":""},{"do":"type","text":"你好\n"}]}`, 1, false},
		"Enter after typing":          {nil, `{"task":"?","moves":[{"do":"click","at":"500,500","on":""},{"do":"type","text":"好"},{"do":"press","key":"enter","on":""}]}`, 2, false},
		"a shortcut":                  {nil, `{"task":"?","moves":[{"do":"press","key":"cmd+q","on":""}]}`, 0, false},
		"nothing said about it":       {nil, `{"task":"?","moves":[{"do":"click","at":"500,500"}]}`, 0, false},
		"another window on top": {func(d *desk) {
			d.windows = append(d.windows, act.Window{ID: 9, PID: 9, X: 300, Y: 200, W: 300, H: 300, Front: 2, Ordered: true, Seen: true})
		}, one, 0, true},
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			d, w, ctx, _ := start(t, c.change)
			// Something changes with every move, so that only the target stops her.
			r := call(w, ctx, c.args)
			if d.count() > c.most || r.Over != c.over {
				t.Fatalf("made %v, over %v: %s", d.made, r.Over, r.Text)
			}
			if d.count() > 0 && strings.Contains(r.Text, "一步没做") {
				t.Fatalf("made %v and says: %s", d.made, r.Text)
			}
			if c.over {
				n := d.count()
				if call(w, ctx, one); d.count() != n {
					t.Fatal("tried again from another side")
				}
			}
		})
	}
}

func TestMessageIsNotSent(t *testing.T) {
	t.Parallel()
	d, w, ctx, _ := start(t, func(d *desk) {
		d.verdict = func(_ int, x Target) (Verdict, error) {
			if x.Typing {
				return Verdict{Mail: sure(0.9)}, nil
			}
			return Verdict{}, nil
		}
	})
	call(w, ctx, `{"task":"?","moves":[{"do":"click","at":"500,500","on":""},{"do":"type","text":"等我一下"}]}`)
	r := call(w, ctx, `{"moves":[{"do":"press","key":"enter","on":""}]}`)
	if d.count() != 2 || !strings.Contains(r.Text, "发给别人") {
		t.Fatal(d.made, r.Text)
	}
}

// The place she chose has changed since the picture she chose it from.
func TestChangedSinceSeen(t *testing.T) {
	t.Parallel()
	d, w, ctx, _ := start(t, nil)
	d.mu.Lock()
	d.screen = func(n int) image.Image { return plain(color.RGBA{255, 140, 0, 255}, n) }
	d.mu.Unlock()
	if r := call(w, ctx, one); d.count() != 0 {
		t.Fatal(d.made, r.Text)
	}
}

// The first target is checked while she warns. That must not let through what
// the check at the moment of the click would have stopped.
func TestCheckedAhead(t *testing.T) {
	t.Parallel()
	t.Run("harm ends it", func(t *testing.T) {
		t.Parallel()
		d, w, ctx, _ := start(t, func(d *desk) {
			d.verdict = func(int, Target) (Verdict, error) { return Verdict{Harm: sure(0.9)}, nil }
		})
		if r := call(w, ctx, one); d.count() != 0 || !r.Over || d.judged != 1 {
			t.Fatal(r.Text, d.made, d.judged)
		}
	})
	for name, change := range map[string]func(*image.RGBA){
		"something else around it": func(m *image.RGBA) {
			draw.Draw(m, image.Rect(0, 300, 640, 480), image.NewUniform(color.Black), image.Point{}, draw.Src)
		},
		"nothing": func(*image.RGBA) {},
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			var mu sync.Mutex
			checked := false
			d, w, ctx, _ := start(t, func(d *desk) {
				d.screen = func(n int) image.Image {
					mu.Lock()
					defer mu.Unlock()
					m := plain(grey, n).(*image.RGBA)
					if checked {
						change(m)
					}
					return m
				}
				d.verdict = func(n int, _ Target) (Verdict, error) {
					mu.Lock()
					defer mu.Unlock()
					checked = true
					if n == 2 {
						return Verdict{Harm: sure(0.9)}, nil // what is there now
					}
					return Verdict{}, nil
				}
			})
			r := call(w, ctx, one)
			if want := map[string]int{"something else around it": 0, "nothing": 1}[name]; d.count() != want {
				t.Fatal(r.Text, d.made, d.judged)
			}
		})
	}
}

// Her own keys are not the player's.
func TestSheMayType(t *testing.T) {
	t.Parallel()
	d, w, ctx, _ := start(t, nil)
	r := call(w, ctx, `{"task":"?","moves":[{"do":"click","at":"500,500","on":""},{"do":"type","text":"abc"},{"do":"press","key":"up","on":""}]}`)
	if d.count() != 3 || r.Over {
		t.Fatal(r.Text, d.made)
	}
}
