package lines

import (
	"context"
	"testing"
)

// voice counts what it has to say.
type voice struct{ speaks []string }

func (v *voice) Transcribe(context.Context, []byte) (string, error) { return "", nil }
func (v *voice) Speak(_ context.Context, text string, pcm func([]int16)) error {
	v.speaks = append(v.speaks, text)
	pcm(make([]int16, 480))
	return nil
}

func TestFixedLinesAreMadeOnce(t *testing.T) {
	t.Parallel()
	f := &voice{}
	l := &Kept{Providers: f, Dir: t.TempDir(), Voice: "a", Texts: Offers}
	for i := 0; i < 2; i++ {
		if err := l.Prepare(context.Background()); err != nil {
			t.Fatal(err)
		}
	}
	n := 0
	if err := l.Speak(context.Background(), Offers[1], func(s []int16) { n += len(s) }); err != nil {
		t.Fatal(err)
	}
	if len(f.speaks) != len(Offers) || n != 480 {
		t.Fatal(len(f.speaks), n)
	}
	l.Voice = "b"
	if _ = l.Prepare(context.Background()); len(f.speaks) != 2*len(Offers) {
		t.Fatal("another voice needs its own sound")
	}
}
