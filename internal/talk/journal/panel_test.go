package journal

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"xiaoke/internal/mind"
	"xiaoke/internal/provider"
	"xiaoke/internal/spend"
	"xiaoke/internal/wire"
)

// The panel shows what is in the books, to the last request, and nothing that
// is not its business.
func TestThePanelAddsUpToTheBooks(t *testing.T) {
	const key, words = "sk-very-secret", "这句话只给她听"
	service := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Model string `json:"model"`
		}
		_ = json.NewDecoder(r.Body).Decode(&in)
		done := `{"choices":[{"delta":{"content":"` + words + `"},"finish_reason":"stop"}]}`
		switch in.Model {
		case "refused":
			http.Error(w, `{"error":{"message":"`+key+`"}}`, http.StatusUnauthorized)
		case "silent": // never says what it cost
			fmt.Fprintf(w, "data: %s\n\ndata: [DONE]\n\n", done)
		case "voice":
			w.Header().Set("Content-Type", "audio/pcm")
			w.Write(make([]byte, 960))
		default:
			fmt.Fprintf(w, "data: %s\n\ndata: %s\n\ndata: [DONE]\n\n", done,
				`{"choices":[],"usage":{"prompt_tokens":1000,"completion_tokens":20,"cost":0.0031,"prompt_tokens_details":{"cached_tokens":600}}}`)
		}
	}))
	defer service.Close()
	slot := func(place provider.Place, id string) provider.Slot {
		return provider.Slot{Model: provider.Model{ID: id, Most: 0.02}, Place: place, Base: service.URL, Key: func() (string, error) { return key, nil }}
	}
	purse := &spend.Purse{File: filepath.Join(t.TempDir(), "spend.json")}
	w := &Panel{Books: purse.Sum}
	log.SetOutput(w)
	defer log.SetOutput(os.Stderr)
	c := &provider.Client{Voice: slot(provider.Voice, "voice"), Meter: purse, Told: w.Request}
	c.Voice.PerCharacter = 0.0001
	say := []any{map[string]string{"role": "user", "content": words}}
	for _, id := range []string{"good", "good", "silent", "refused"} {
		r, err := c.Converse(t.Context(), slot(provider.Talk, id), "", say, nil, provider.Heard{})
		if (err != nil) != (id == "refused") {
			t.Fatal(id, err)
		}
		w.Step(mind.Step{Kind: "answered", Who: "talk", Text: words, Reply: &r, Err: err})
		if e := (*provider.Error)(nil); errors.As(err, &e) {
			log.Print(e.Log())
		}
	}
	w.Step(mind.Step{Kind: "start", Text: words})
	if err := c.Speak(context.Background(), words, func([]int16) {}); err != nil {
		t.Fatal(err)
	}
	seen := func() (sum float64, basis map[wire.Basis]int, events []wire.Event) {
		events, _ = w.After(0)
		basis = map[wire.Basis]int{}
		for _, e := range events {
			if e.Request != nil {
				sum += e.Request.Cost
				basis[e.Request.Basis]++
			}
		}
		return
	}
	// What never said its price is booked a moment later.
	for end := time.Now().Add(5 * time.Second); time.Now().Before(end); time.Sleep(10 * time.Millisecond) {
		if _, basis, _ := seen(); basis[wire.AtMost] == 1 {
			break
		}
	}
	sum, basis, events := seen()
	if books := purse.Sum(); math.Abs(sum-books.Today) > 1e-12 || books.Today < 0.0262 || !books.Unsure {
		t.Fatalf("the panel has %v, the books %+v", sum, books)
	}
	if basis[wire.Told] != 3 || basis[wire.Counted] != 1 || basis[wire.AtMost] != 1 {
		t.Fatal(basis)
	}
	if e := events[0].Request; e.In != 1000 || e.Cached != 600 || e.Out != 20 || e.Place != string(provider.Talk) {
		t.Fatal(e)
	}
	b, err := json.Marshal(events)
	if err != nil || strings.Contains(string(b), key) || strings.Contains(string(b), words) || !strings.Contains(string(b), `"log":`) {
		t.Fatal(err, string(b))
	}
}
