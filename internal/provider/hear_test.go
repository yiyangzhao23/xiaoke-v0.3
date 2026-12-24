package provider

import (
	"context"
	"io"
	"net/http"
	"testing"
)

func TestTranscribe(t *testing.T) {
	c, m := serve(t, func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, `{"text":"你好","usage":{"cost":0.001}}`)
	})
	if text, err := c.Transcribe(context.Background(), wav()); err != nil || text != "你好" || m.cost != 0.001 {
		t.Fatal(text, err, m)
	}
	c, _ = serve(t, func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, `{"error":"x"}`) })
	if _, err := c.Transcribe(context.Background(), wav()); kindOf(err) != KindResponse {
		t.Fatal("an answer without text passed as silence: ", err)
	}
}
