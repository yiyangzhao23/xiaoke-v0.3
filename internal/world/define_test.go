package world

import (
	"context"
	"encoding/json"
	"slices"
	"strings"
	"testing"

	"xiaoke/internal/act"
	"xiaoke/internal/tool"
)

func TestAgreement(t *testing.T) {
	tools := define()
	all := 0
	for i := range tools {
		tools[i].Run = func(context.Context, json.RawMessage) tool.Result { return tool.Result{} }
		n := len(tools[i].Name) + len(tools[i].About) + len(tools[i].Params)
		all += n
		t.Logf("%s: %d characters of About, %d bytes of Params, %d bytes together", tools[i].Name, len([]rune(tools[i].About)), len(tools[i].Params), n)
	}
	t.Logf("all: %d bytes", all)
	if err := tool.Check(tools); err != nil {
		t.Error(err)
	}
	var moves struct {
		Properties struct {
			Moves struct {
				Items struct {
					Properties struct {
						Do struct{ Enum []string }
					}
				}
			}
		}
	}
	if err := json.Unmarshal(tools[1].Params, &moves); err != nil || !slices.Equal(moves.Properties.Moves.Items.Properties.Do.Enum, Does) {
		t.Error("the model reads of other moves than the program knows", err)
	}
}

// She must not read of a key that the program then refuses.
func TestKeysSheReadsOf(t *testing.T) {
	text, _, _ := strings.Cut(strings.TrimPrefix(define()[1].More["keys"], "key 写一个键："), "，")
	n := 0
	for _, k := range strings.Fields(text) {
		if k == "到" {
			continue
		}
		if n++; !act.Key(k) {
			t.Error(k)
		}
	}
	if n < 15 {
		t.Error("only ", n, " keys found in: ", text)
	}
}
