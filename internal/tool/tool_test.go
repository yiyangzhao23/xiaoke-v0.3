package tool

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
)

func TestCheck(t *testing.T) {
	run := func(context.Context, json.RawMessage) Result { return Result{} }
	object := json.RawMessage(`{"type":"object"}`)
	good := Tool{Name: "look", About: "看一眼。", Params: object, Run: run}
	if err := Check([]Tool{good}); err != nil {
		t.Fatal(err)
	}
	for why, change := range map[string]func(*Tool){
		"name":   func(x *Tool) { x.Name = "Look!" },
		"about":  func(x *Tool) { x.About = strings.Repeat("看", MostAbout+1) },
		"silent": func(x *Tool) { x.About = "" },
		"schema": func(x *Tool) { x.Params = json.RawMessage(`{"type":"string"}`) },
		"long": func(x *Tool) {
			x.Params = json.RawMessage(`{"type":"object","x":"` + strings.Repeat("a", MostParams) + `"}`)
		},
		"run": func(x *Tool) { x.Run = nil },
	} {
		bad := good
		change(&bad)
		if Check([]Tool{bad}) == nil {
			t.Errorf("%s: accepted", why)
		}
	}
	if Check([]Tool{good, good}) == nil {
		t.Error("the same name twice: accepted")
	}
	var many []Tool
	for _, n := range []string{"aa", "bb", "cc", "dd", "ee", "ff", "gg", "hh"} {
		x := good
		x.Name, x.About = n, strings.Repeat("看", MostAbout)
		many = append(many, x)
	}
	if Check(many) == nil {
		t.Error("too much to read with every answer: accepted")
	}
}
