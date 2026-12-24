package companion

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"testing"
	"time"
	"xiaoke/internal/provider"
)

// picture paints a 640x360 scene: a background, and a square at x.
func picture(bg uint8, x, size int) []byte {
	m := image.NewRGBA(image.Rect(0, 0, 640, 360))
	for y := 0; y < 360; y++ {
		for i := 0; i < 640; i++ {
			c := color.RGBA{bg, bg / 2, 80, 255}
			if i >= x && i < x+size && y >= 100 && y < 100+size {
				c = color.RGBA{240, 220, 60, 255}
			}
			m.Set(i, y, c)
		}
	}
	var b bytes.Buffer
	_ = jpeg.Encode(&b, m, &jpeg.Options{Quality: 70})
	return b.Bytes()
}

type clock struct {
	w Watcher
	t time.Time
}

func (c *clock) look(p []byte) (Seen, Facts) {
	c.t = c.t.Add(time.Second)
	s, f, _ := c.w.Look(p, c.t)
	return s, f
}

func TestAStillPictureIsReportedOnce(t *testing.T) {
	c := &clock{t: time.Unix(1000, 0)}
	news, still := 0, picture(90, 200, 60)
	for i := 0; i < 600; i++ {
		if s, _ := c.look(still); s == New {
			news++
		}
	}
	if news != 1 {
		t.Fatal("ten still minutes should be one look, not ", news)
	}
}

func TestAChangeIsReportedWhenItHasComeToRest(t *testing.T) {
	c := &clock{t: time.Unix(1000, 0)}
	c.look(picture(90, 100, 60))
	c.look(picture(90, 100, 60))
	for x := 150; x < 350; x += 50 {
		if s, _ := c.look(picture(90, x, 60)); s != Moving {
			t.Fatal("still moving at ", x, s)
		}
	}
	if s, _ := c.look(picture(90, 300, 60)); s != New {
		t.Fatal("at rest: ", s)
	}
	if s, _ := c.look(picture(90, 300, 60)); s != Same {
		t.Fatal("nothing new: ", s)
	}
}

func TestAGameThatNeverRestsIsLookedAtNowAndThen(t *testing.T) {
	c := &clock{t: time.Unix(1000, 0)}
	news := 0
	for i := 0; i < 60; i++ {
		if s, _ := c.look(picture(90, (i*70)%500, 90)); s == New {
			news++
		}
	}
	if news < 4 || news > 8 {
		t.Fatal("looks in a minute: ", news)
	}
}

func TestTheSamePictureComingBackIsCounted(t *testing.T) {
	c := &clock{t: time.Unix(1000, 0)}
	var f Facts
	for i := 0; i < 4; i++ {
		for _, x := range []int{100, 100, 400, 400} {
			if s, g := c.look(picture(90, x, 80)); s == New {
				f = g
			}
		}
	}
	if f.Back != 3 {
		t.Fatal("came back: ", f.Back)
	}
	if f.Here < 10 {
		t.Fatal("still the same place: ", f.Here)
	}
}

func TestBlackOrBrokenIsNotNothing(t *testing.T) {
	c := &clock{t: time.Unix(1000, 0)}
	c.look(picture(90, 100, 60))
	black := func() []byte {
		var b bytes.Buffer
		_ = jpeg.Encode(&b, image.NewYCbCr(image.Rect(0, 0, 640, 360), image.YCbCrSubsampleRatio420), nil)
		return b.Bytes()
	}()
	var s Seen
	for i := 0; i < darkFor; i++ {
		s, _ = c.look(black)
	}
	if s != CantSee {
		t.Fatal(s)
	}
	for i := 0; i < darkFor; i++ {
		s, _ = c.look([]byte("no picture"))
	}
	if s != CantSee {
		t.Fatal(s)
	}
	if s, _ = c.look(picture(90, 100, 60)); s == CantSee {
		t.Fatal("she sees again")
	}
}

func TestReasonsForSilenceWin(t *testing.T) {
	l := Levels["chatty"]
	win := Verdict{Moment: sure(0.95, 0.25)}
	for name, c := range map[string]struct {
		v    Verdict
		want bool
	}{
		"a win":           {win, true},
		"during a letter": {Verdict{Moment: sure(0.95, 0.25), Busy: sure(0.9, 0.85)}, false},
		"a payment page":  {Verdict{Stuck: sure(0.9, 0.25), Apart: sure(0.9, 0.85)}, false},
		"stuck":           {Verdict{Stuck: sure(0.7, 0.25)}, true},
		"nothing much":    {Verdict{Moment: sure(0.2, 0.25), Stuck: sure(0.15, 0.25)}, false},
	} {
		if _, ok := l.Speaks(c.v); ok != c.want {
			t.Error(name, ok)
		}
	}
	if l.May(Facts{}, 10*time.Second) || !l.May(Facts{}, time.Hour) {
		t.Error("the time between two remarks")
	}
}

// Fast play in one small arena shows the same picture again and again.
func TestAFightIsNotBeingStuck(t *testing.T) {
	c := &clock{t: time.Unix(1000, 0)}
	looks := 0
	for i := 0; i < 120; i++ {
		s, f := c.look(picture(90, []int{0, 200, 400}[i%3], 90))
		if s != New {
			continue
		}
		looks++
		if !f.Fast || f.Back != 0 {
			t.Fatal(f)
		}
	}
	if looks == 0 {
		t.Fatal("never looked")
	}
}

// A window whose content is black still shows its title bar.
func TestBlackUnderATitleBar(t *testing.T) {
	m := image.NewYCbCr(image.Rect(0, 0, 640, 360), image.YCbCrSubsampleRatio420)
	for i := range m.Cb {
		m.Cb[i], m.Cr[i] = 128, 128
	}
	for i := 0; i < 640*24; i++ {
		m.Y[i] = 200
	}
	var b bytes.Buffer
	_ = jpeg.Encode(&b, m, nil)
	c := &clock{t: time.Unix(1000, 0)}
	for i := 1; i <= mostlyFor; i++ {
		if s, _ := c.look(b.Bytes()); (s == CantSee) != (i == mostlyFor) {
			t.Fatal(i, s)
		}
	}
}

// A loss: play, a cut away, and a cut back to where the level began.
func TestThrownBackIsTheEndOfPlay(t *testing.T) {
	c := &clock{t: time.Unix(1000, 0)}
	start := picture(90, 0, 60)
	c.look(start)
	c.look(start)
	for life := 1; life <= 3; life++ {
		for i := 0; i < 12; i++ {
			c.look(picture(90, 100+40*i, 90))
		}
		c.look(picture(200, 300, 60)) // a flash of another scene
		s, f := c.look(start)
		if s != New || f.Fast || !f.Ended || f.Again != life {
			t.Fatal(life, s, f)
		}
		if c.w.Action(c.t) == nil {
			t.Fatal("no picture of the action")
		}
		c.look(picture(90, 100, 90)) // the next try starts at once
		if r := c.w.Running(c.t); r > 2*time.Second {
			t.Fatal("running since", r)
		}
	}
	// Nine minutes elsewhere: that place is behind the player.
	for i := 0; i < 540; i++ {
		c.look(picture(200, 5*(i%90), 90))
	}
	if _, f := c.look(start); f.Again != 0 {
		t.Fatal(f)
	}
}

// Whatever 安静 allows, 刚好 allows, and 话多 allows what 刚好 does.
// Only 话多 may show the judging model a picture nobody asked about.
func TestOnlyTheChattyLevelSendsPicturesUnasked(t *testing.T) {
	for name, want := range map[string]bool{"quiet": false, "normal": false, "chatty": true} {
		if Levels[name].May(Facts{Back: 9, Again: 9}, time.Hour) != want {
			t.Error(name)
		}
	}
}

func TestWhenSheOffersHelp(t *testing.T) {
	long := time.Hour
	for name, c := range map[string]struct {
		level         string
		f             Facts
		offered, said time.Duration
		want          bool
	}{
		"starts over again and again": {"normal", Facts{Again: 4}, long, long, true},
		"the same picture, a puzzle":  {"normal", Facts{Back: 5}, long, long, true},
		"skips scenes":                {"normal", Facts{Again: 3}, long, long, false},
		"sits and thinks":             {"normal", Facts{Here: 900}, long, long, false},
		"fast play":                   {"normal", Facts{Back: 9, Fast: true}, long, long, false},
		"offered a while ago":         {"normal", Facts{Again: 9}, 4 * time.Minute, long, false},
		"we have just talked":         {"normal", Facts{Again: 9}, long, time.Minute, false},
		"quiet":                       {"quiet", Facts{Again: 9}, long, long, false},
		"the chatty level offers too": {"chatty", Facts{Again: 9}, long, long, true},
	} {
		if Levels[c.level].Offer(c.f, c.offered, c.said) != c.want {
			t.Error(name)
		}
	}
}

// A question goes with the scene before this one, also while this one rests.
func TestWhatAQuestionGoesWith(t *testing.T) {
	c := &clock{t: time.Unix(1000, 0)}
	a, b := picture(40, 100, 60), picture(200, 100, 60)
	c.look(a)
	c.look(a)
	c.look(b)
	c.look(b)
	before, _ := c.w.Now(c.t)
	if !bytes.Equal(before, a) {
		t.Fatal("not the scene before")
	}
}

func sure(p, limit float64) provider.Answer { return provider.Answer{P: p, Yes: p >= limit} }
