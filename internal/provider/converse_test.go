package provider

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"xiaoke/internal/tool"
)

func TestConverseKeepsWordsCallsAndThoughtsInOrder(t *testing.T) {
	stream := `{"choices":[{"delta":{"reasoning_details":[{"type":"reasoning.text","text":"想","index":0}]}}]}
{"choices":[{"delta":{"reasoning_details":[{"type":"reasoning.text","text":"好了","index":0}]}}]}
{"choices":[{"delta":{"content":"我看"}}]}
{"choices":[{"delta":{"content":"看。\n"}}]}
{"choices":[{"delta":{"tool_calls":[{"index":0,"id":"a","function":{"name":"look","arguments":""}}]}}]}
{"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\"when\":"}}]}}]}
{"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"\"now\"}"}},{"index":1,"id":"b","function":{"name":"more","arguments":"{}"}}],"reasoning_details":[{"type":"reasoning.encrypted","data":"x","id":"a","index":0}]},"finish_reason":"tool_calls"}]}
{"choices":[],"usage":{"prompt_tokens":9,"completion_tokens":4,"cost":0.001,"prompt_tokens_details":{"cached_tokens":5}}}
[DONE]`
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		for _, l := range strings.Split(stream, "\n") {
			fmt.Fprintf(w, "data: %s\n\n", l)
		}
	}))
	defer server.Close()
	c := &Client{}
	var order []string
	r, err := c.Converse(context.Background(), Slot{Base: server.URL, Open: true, Key: func() (string, error) { return "", nil }}, "s",
		[]any{map[string]any{"role": "user", "content": "看"}}, []tool.Tool{{Name: "look"}},
		Heard{Text: func(s string) { order = append(order, s) }, Call: func(n string) { order = append(order, "call "+n) }})
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"我看", "看。\n", "call look", "call more"}; !reflect.DeepEqual(order, want) {
		t.Errorf("order %q", order)
	}
	if len(r.Calls) != 2 || string(r.Calls[0].Args) != `{"when":"now"}` || r.Calls[1].ID != "b" {
		t.Errorf("calls %+v", r.Calls)
	}
	if r.In != 9 || r.Cached != 5 || r.Cost != 0.001 {
		t.Errorf("usage %+v", r)
	}
	thoughts := r.Message["reasoning_details"].([]map[string]any)
	if len(thoughts) != 2 || thoughts[0]["text"] != "想好了" || thoughts[1]["data"] != "x" {
		t.Errorf("thoughts %v", thoughts)
	}
}

func TestABrokenAnswerNeverPassesAsWhole(t *testing.T) {
	for body, want := range map[string]Kind{
		"data: {\"choices\":[{\"delta\":{\"content\":\"你\"}}]}\n\n":                                              KindResponse,
		"data: {\"error\":{\"message\":\"" + fakeKey + "\"},\"choices\":[]}\n\n":                                 KindServer,
		"data: {\"choices\":[{\"delta\":{\"content\":\"你\"},\"finish_reason\":\"length\"}]}\n\ndata: [DONE]\n\n": KindResponse,
	} {
		c, m := serve(t, func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, body) })
		_, err := c.Converse(context.Background(), c.Talk, "", []any{map[string]string{"role": "user", "content": "?"}}, nil, Heard{})
		if kindOf(err) != want || m.asked != 1 || m.known || strings.Contains(err.Error(), "0123") {
			t.Errorf("%q: %v, %+v", body, err, m)
		}
	}
}
