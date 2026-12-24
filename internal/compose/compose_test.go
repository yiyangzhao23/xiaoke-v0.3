package compose

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"xiaoke/internal/book"
	"xiaoke/internal/provider"
)

func on() string { return "m" }

// No round begins that could go beyond what one movement may cost, and none
// after the player has switched it off.
func TestStopsForMoneyAndWhenSwitchedOff(t *testing.T) {
	for _, off := range []int{0, 1} {
		asked := 0
		c := Composer{Most: func() float64 { return 0.24 },
			Model: func() string {
				if off > 0 && asked >= off {
					return ""
				}
				return "m"
			},
			Ask: func(context.Context, []any) (provider.Reply, error) {
				asked++
				return provider.Reply{Text: `{"name":"跳","line":{"bpm":1}}`, Cost: 0.15}, nil
			},
			Practise: func(_ context.Context, line json.RawMessage, _ string) (Tried, error) { return Tried{Line: line}, nil },
		}
		if p, err := c.Make(t.Context(), book.Draft{}, nil); err != nil || p.Name != "跳" || asked != 2-off {
			t.Fatal(p, err, asked)
		}
	}
}

func TestWritesPractisesAndCorrects(t *testing.T) {
	answers := []string{"好的：\n```json\n{\"name\":\"圆圈舞\",\"about\":\"转圈\",\"line\":{\"bpm\":1}}\n```", "没有", `{"name":"华尔兹","line":{"bpm":2}}`, `{"ok":true}`}
	var asked [][]any
	var shown []string
	c := Composer{Model: on, Most: func() float64 { return 0.24 },
		Ask: func(_ context.Context, m []any) (provider.Reply, error) {
			asked = append(asked, m)
			return provider.Reply{Text: answers[len(asked)-1], Model: "m", Cost: 0.01}, nil
		},
		Practise: func(_ context.Context, line json.RawMessage, _ string) (Tried, error) {
			return Tried{Line: line, Text: "右手没够到 " + string(line)}, nil
		},
		Shown: func(l json.RawMessage) { shown = append(shown, string(l)) },
	}
	p, err := c.Make(t.Context(), book.Draft{Words: []string{"跳个圆圈舞", "手再高一点"}}, &book.Page{Name: "圆圈舞"})
	if err != nil || p.Name != "圆圈舞" || string(p.Line) != `{"bpm":2}` || p.By != "m" || len(shown) != 2 {
		t.Fatalf("%+v %v %v", p, err, shown)
	}
	said := func(i int) string { b, _ := json.Marshal(asked[i][len(asked[i])-1]); return string(b) }
	if !strings.Contains(said(0), "手再高一点") || !strings.Contains(said(1), "右手没够到") || !strings.Contains(said(2), "不是一个完整的 JSON") {
		t.Fatal(said(0), said(1), said(2))
	}
}

func TestKeepsTheBestWhenItBreaksOff(t *testing.T) {
	n := 0
	c := Composer{Model: on, Most: func() float64 { return 0.24 },
		Ask: func(context.Context, []any) (provider.Reply, error) {
			if n++; n > 1 {
				return provider.Reply{}, errors.New("no money")
			}
			return provider.Reply{Text: `{"name":"跳","line":{"bpm":1}}`}, nil
		},
		Practise: func(_ context.Context, line json.RawMessage, _ string) (Tried, error) { return Tried{Line: line}, nil },
	}
	if p, err := c.Make(t.Context(), book.Draft{}, nil); err != nil || p.Name != "跳" {
		t.Fatal(p, err)
	}
	if _, err := c.Make(t.Context(), book.Draft{}, nil); !errors.Is(err, ErrNothing) {
		t.Fatal(err)
	}
}

func TestSaysNo(t *testing.T) {
	asked := 0
	c := Composer{Model: on, Most: func() float64 { return 0.24 },
		Ask: func(context.Context, []any) (provider.Reply, error) {
			asked++
			return provider.Reply{Text: `{"no":true}`}, nil
		},
		Practise: func(context.Context, json.RawMessage, string) (Tried, error) {
			t.Error("practised")
			return Tried{}, nil
		},
	}
	if _, err := c.Make(t.Context(), book.Draft{}, nil); !errors.Is(err, ErrNo) || asked != 1 {
		t.Fatal(err, asked)
	}
}

// What was written before the page went away is practised first, and not paid
// for again.
func TestGoesOnWhereItWasLeft(t *testing.T) {
	var kept book.Draft
	asked, gone := 0, true
	c := Composer{Model: on, Most: func() float64 { return 0.24 },
		Ask: func(_ context.Context, m []any) (provider.Reply, error) {
			if asked++; asked > 1 {
				if len(m) != 4 {
					t.Errorf("%d messages", len(m))
				}
				return provider.Reply{Text: `{"ok":true}`, Cost: 0.1}, nil
			}
			return provider.Reply{Text: `{"name":"跳","line":{"bpm":1}}`, Cost: 0.1}, nil
		},
		Practise: func(_ context.Context, line json.RawMessage, _ string) (Tried, error) {
			if gone {
				return Tried{}, errors.New("the page is gone")
			}
			return Tried{Line: line, Text: "跳了"}, nil
		},
		Keep: func(d book.Draft) { kept = d },
	}
	if _, err := c.Make(t.Context(), book.Draft{Words: []string{"跳"}}, nil); err == nil {
		t.Fatal("it has not been practised")
	}
	gone = false
	p, err := c.Make(t.Context(), kept, nil)
	if err != nil || p.Name != "跳" || asked != 2 || kept.Begun != 2 || kept.Spent != 0.2 {
		t.Fatal(p, err, asked, kept)
	}
}
