package talk

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"sync/atomic"
	"testing"
	"time"

	"xiaoke/internal/companion"
	"xiaoke/internal/provider"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/wire"
)

func shot(v uint8) []byte {
	m := image.NewRGBA(image.Rect(0, 0, 320, 180))
	for i := range m.Pix {
		m.Pix[i] = v
	}
	m.Set(0, 0, color.RGBA{255, 0, 0, 255})
	var b bytes.Buffer
	_ = jpeg.Encode(&b, m, nil)
	return b.Bytes()
}

func watching(t *testing.T, f *fakeProviders, v companion.Verdict, err error) (*harness, func(kind uint32, v uint8), *atomic.Int32) {
	asked := new(atomic.Int32)
	h := startWith(t, f, f.minds(), func(c *Conversation) {
		c.Judge = func(context.Context, []byte, []byte, []byte, companion.Facts) (companion.Verdict, error) {
			asked.Add(1)
			return v, err
		}
	})
	h.msg(wire.Level{Level: "chatty"})
	h.msg(wire.Watch{Open: true})
	return h, func(kind uint32, v uint8) {
		h.in <- raw(kind, shot(v))
	}, asked
}

// change shows two pictures, each at rest.
func change(show func(uint32, uint8)) {
	for _, v := range []uint8{90, 90, 200, 200} {
		show(wire.SmallPicture, v)
	}
}

func TestShePipesUpAboutAPicture(t *testing.T) {
	t.Parallel()
	f := &fakeProviders{reply: []string{"门开啦。\n"}}
	h, show, _ := watching(t, f, companion.Verdict{Moment: provider.Answer{P: 0.99, Yes: true}}, nil)
	from := 0
	change(show)
	wait[wire.Urge](t, h, &from)
	h.msg(wire.Remark{Turn: 1})
	if done := h.speak(t, 1, &from); done.Cut == true {
		t.Fatal(done)
	}
	f.mu.Lock()
	q := f.chats[0]
	f.mu.Unlock()
	if !q.see || q.pictures != 2 {
		t.Fatal("she needs the picture and the one before it:", q.see, q.pictures)
	}
	if count[wire.Transcript](h.page) != 0 {
		t.Fatal("the player said nothing")
	}
}

func TestAQuestionTakesThePictureAlong(t *testing.T) {
	t.Parallel()
	f := &fakeProviders{reply: []string{"好。\n"}}
	h, _, _ := watching(t, f, companion.Verdict{}, nil)
	from := 0
	h.msg(wire.Text{Turn: 1, Text: "看看这是什么？"})
	h.speak(t, 1, &from)
	h.msg(wire.Watch{})
	h.msg(wire.Text{Turn: 2, Text: "再看看呢？"})
	h.speak(t, 2, &from)
	f.mu.Lock()
	defer f.mu.Unlock()
	if last := f.chats[len(f.chats)-1]; f.chats[0].pictures+f.chats[1].pictures != 1 || last.pictures != 0 {
		t.Fatal("a picture with the first, none once the sharing has ended: ", f.chats)
	}
}

func TestSilenceWhenTheGateFailsOrIsOff(t *testing.T) {
	t.Parallel()
	for name, c := range map[string]struct {
		v   companion.Verdict
		err error
	}{"an error": {companion.Verdict{Moment: provider.Answer{P: 1, Yes: true}}, errors.New("no")}, "nothing much": {}} {
		h, show, asked := watching(t, &fakeProviders{}, c.v, c.err)
		change(show)
		for i := 0; i < 500 && asked.Load() == 0; i++ {
			time.Sleep(10 * time.Millisecond)
		}
		time.Sleep(100 * time.Millisecond) // a second question or a word would come now
		if count[wire.Urge](h.page) != 0 {
			t.Error(name, h.types())
		}
		if asked.Load() != 1 {
			t.Error(name, "asked", asked.Load())
		}
	}
}

func TestNothingIsAskedOnceSheStopsLooking(t *testing.T) {
	t.Parallel()
	h, show, asked := watching(t, &fakeProviders{}, companion.Verdict{Moment: provider.Answer{P: 1, Yes: true}}, nil)
	h.msg(wire.Watch{})
	change(show)
	time.Sleep(100 * time.Millisecond)
	if asked.Load() != 0 {
		t.Fatal(asked.Load())
	}
}

func TestBlackPicturesAreSaid(t *testing.T) {
	t.Parallel()
	h, show, _ := watching(t, &fakeProviders{}, companion.Verdict{}, nil)
	from := 0
	for i := 0; i < 3; i++ {
		show(wire.SmallPicture, 0)
	}
	if m := wait[wire.Sight](t, h, &from); m.Black != true {
		t.Fatal(m)
	}
	show(wire.SmallPicture, 90)
	show(wire.SmallPicture, 90)
	if m := wait[wire.Sight](t, h, &from); m.Black != false {
		t.Fatal(m)
	}
}

// Saying nothing is an answer: no error, and the wait before the next
// remark does not start.
func TestSheMayChooseSilence(t *testing.T) {
	t.Parallel()
	f := &fakeProviders{reply: []string{}}
	h, show, asked := watching(t, f, companion.Verdict{Moment: provider.Answer{P: 0.99, Yes: true}}, nil)
	from := 0
	change(show)
	wait[wire.Urge](t, h, &from)
	h.msg(wire.Remark{Turn: 1})
	if done := wait[wire.Done](t, h, &from); done.History != "" {
		t.Fatal(done)
	}
	f.mu.Lock()
	calls := len(f.chats)
	f.mu.Unlock()
	if calls != 1 {
		t.Fatal("asked again after silence", calls)
	}
	if count[wire.Error](h.page) != 0 {
		t.Error(h.types())
	}
	change(show)
	wait[wire.Urge](t, h, &from)
	if asked.Load() < 2 { // the second round holds two changes
		t.Fatal(asked.Load())
	}
}

// again shows two scenes in turn until one has come back often enough.
func again(show func(uint32, uint8)) {
	for i := 0; i < 7; i++ {
		change(show)
	}
}

func TestSheOffersHelpWithoutAModel(t *testing.T) {
	t.Parallel()
	f := &fakeProviders{}
	h, show, asked := watching(t, f, companion.Verdict{Moment: provider.Answer{P: 1, Yes: true}}, nil)
	h.msg(wire.Level{Level: "normal"})
	from := 0
	again(show)
	wait[wire.Urge](t, h, &from)
	h.msg(wire.Remark{Turn: 1})
	if done := h.speak(t, 1, &from); done.History != lines.Offers[0] {
		t.Fatal(done)
	}
	again(show)
	time.Sleep(100 * time.Millisecond)
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.chats) != 0 || asked.Load() != 0 {
		t.Fatal("a picture left the computer", len(f.chats), asked.Load())
	}
	if urges := count[wire.Urge](h.page); urges != 1 {
		t.Fatal("offered again at once", urges)
	}
}

func TestQuietNeverSpeaksFirst(t *testing.T) {
	t.Parallel()
	h, show, asked := watching(t, &fakeProviders{}, companion.Verdict{Moment: provider.Answer{P: 1, Yes: true}}, nil)
	h.msg(wire.Level{Level: "quiet"})
	again(show)
	time.Sleep(100 * time.Millisecond)
	if count[wire.Urge](h.page) != 0 {
		t.Fatal(h.types())
	}
	if asked.Load() != 0 {
		t.Fatal("asked the judge")
	}
}

func TestARemarkThatComesTooLateIsDropped(t *testing.T) {
	t.Parallel()
	for since, want := range map[time.Duration]bool{7 * time.Second: false, 9 * time.Second: true} {
		for why, own := range map[reason]bool{moment: true, stuck: true, offer: false, "": false} {
			r := &turn{start: time.Now().Add(-since), unasked: why}
			if r.late() != (want && own) {
				t.Error(since, why)
			}
			r.voice.playing = true
			if r.late() {
				t.Error("cut off while speaking")
			}
		}
	}
}
