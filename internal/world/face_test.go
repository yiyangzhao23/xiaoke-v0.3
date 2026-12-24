package world

import (
	"context"
	"encoding/json"
	"testing"

	"xiaoke/internal/act"
	"xiaoke/internal/tool"
)

// The page promises that a picture from the camera leaves the computer only
// when the player speaks to her. What woke her otherwise must not take one.
func TestCameraOnlyWhenThePlayerSpeaks(t *testing.T) {
	taken := 0
	w := &World{
		Shared: func() Shared { return Shared{Camera: true} },
		Face:   func(context.Context, *Part) ([]byte, error) { taken++; return []byte("jpeg"), nil },
	}
	for _, args := range []string{`{}`, `{"of":"camera"}`} {
		look := func(turn Turn) tool.Result {
			return w.look(WithTurn(t.Context(), turn), json.RawMessage(args))
		}
		if r := look(Turn{}); taken != 0 || len(r.Pictures) != 0 || r.Text == "" {
			t.Fatalf("%s: %d taken without the player's words: %+v", args, taken, r)
		}
		if r := look(Turn{Asked: true}); taken != 1 || len(r.Pictures) != 1 {
			t.Fatalf("%s: none for the player: %+v", args, r)
		}
		taken = 0
	}
}

// The window is looked at only for the player's words, or when what woke her has
// to do with it. Saying hello to the camera has not.
func TestWindowOnlyWhenItIsAboutThat(t *testing.T) {
	taken := 0
	w := &World{
		Shared:  func() Shared { return Shared{On: true, Camera: true} },
		Picture: func(context.Context, *Part) ([]byte, error) { taken++; return []byte("jpeg"), nil },
		Face:    func(context.Context, *Part) ([]byte, error) { t.Error("the camera was used"); return nil, nil },
	}
	for _, c := range []struct{ asked, woken, looks bool }{{}, {woken: true, looks: true}, {asked: true, looks: true}} {
		taken = 0
		ctx := WithTurn(t.Context(), Turn{Asked: c.asked, Woken: c.woken})
		w.look(ctx, json.RawMessage(`{"of":"window"}`))
		if (taken > 0) != c.looks {
			t.Errorf("%+v: %d taken", c, taken)
		}
	}
	taken = 0
	hands := &World{Shared: w.Shared, Picture: w.Picture, Hands: struct{ act.Reach }{}}
	hands.computer(WithTurn(t.Context(), Turn{}), json.RawMessage(`{"task":"x","moves":[{"do":"click","on":"500,500"}]}`))
	if taken != 0 {
		t.Errorf("%d taken by her hands", taken)
	}
}
