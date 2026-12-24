package mind

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"xiaoke/internal/provider"
)

// What the player did not hear, she has not said.
func TestOnlyWhatWasHeardStays(t *testing.T) {
	d := newDesk(t, func(_ context.Context, _ *desk, on provider.Heard) (provider.Reply, error) {
		return say(on, "{\"head\":\"nod\"}\n第一句。\n{\"do\":\"wave\"}\n第二句。\n"), nil
	}, nil, always(0), nil)
	for _, heard := range []int{0, 2, 4, 6} {
		turn := d.Begin(context.Background(), In{Words: "说"})
		turn.End()
		turn.Keep(heard)
	}
	d.Begin(context.Background(), In{Words: "说"}).End()
	var got []struct{ Role, Content string }
	if err := json.Unmarshal([]byte(strings.TrimPrefix(d.asked[4], "quick ")), &got); err != nil {
		t.Fatal(err)
	}
	for i, want := range []string{"{}", "{\"head\":\"nod\"}\n第一", "{\"head\":\"nod\"}\n第一句。", "{\"head\":\"nod\"}\n第一句。\n{\"do\":\"wave\"}\n第二"} {
		if c := got[2+2*i].Content; c != want {
			t.Errorf("%d: %q, want %q", i, c, want)
		}
	}
}

// A long evening: requests stay short, and the front of each is the same as
// before except where the conversation was folded. That is what makes it cheap.
func TestLongTalkStaysShortAndItsFrontStays(t *testing.T) {
	folds := 0
	d := newDesk(t, func(_ context.Context, d *desk, on provider.Heard) (provider.Reply, error) {
		if d.asked[len(d.asked)-1] == "" || strings.Contains(d.asked[len(d.asked)-1], "记成几句话") {
			folds++
			return provider.Reply{Text: "他叫小北，在玩第三关。"}, nil
		}
		return say(on, "{\"face\":\"smile\"}\n嗯，这个我也琢磨过，确实有点意思，咱们慢慢来。\n"), nil
	}, nil, always(0), nil)
	before, moved := "", 0
	for i := range 400 {
		d.Begin(context.Background(), In{Words: fmt.Sprintf("第%d句，我刚才又试了一次还是没跳过去，你说怎么办才好呢", i)}).End()
		now := d.asked[len(d.asked)-1]
		if n := len([]rune(now)); n > 11000 {
			t.Fatalf("turn %d: %d characters", i, n)
		}
		if before != "" && !strings.HasPrefix(now, before[:strings.LastIndex(before, `{"content":"（程序：现在`)]) {
			moved++
		}
		before = now
		if err := d.Fold(context.Background()); err != nil {
			t.Fatal(err)
		}
	}
	if folds == 0 || moved > folds {
		t.Errorf("folded %d times, front moved %d times", folds, moved)
	}
	t.Logf("400 turns, folded %d times, last request %d characters", folds, len([]rune(before)))
}
