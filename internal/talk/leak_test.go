package talk

import (
	"bytes"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"xiaoke/internal/mind"
	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

// The server log of a failed provider call carries no part of the key,
// even when the provider echoes it whole, as a prefix, as a suffix and
// split across fields.
func TestProviderErrorLogCarriesNoKey(t *testing.T) {
	const key = "sk-Zq9XvR2mLp7WkT4nYb8H"
	body := `{"error":{"message":"bad key ` + key + `","type":"` + key[:8] + `",` +
		`"param":"…` + key[len(key)-8:] + `","code":"` + key[:12] + `"},"detail":"` + key[12:] + `"}`
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(400)
		io.WriteString(w, body)
	}))
	defer srv.Close()
	var out bytes.Buffer
	log.SetOutput(&out)
	defer log.SetOutput(os.Stderr)
	slot := provider.Slot{Model: provider.Model{ID: "m"}, Base: srv.URL, Key: func() (string, error) { return key, nil }}
	client := &provider.Client{Talk: slot, Hear: slot, Voice: slot, Attention: slot, HTTP: srv.Client()}
	m := mind.Live(func() *provider.Client { return client }, func(*provider.Client) provider.Slot { return slot })
	h := startWith(t, client, Minds{Quick: m, See: m, Attention: mind.NewAttention(client)})
	h.msg(wire.Text{Turn: 1, Text: "你好"})
	from := 0
	wait[wire.Error](t, h, &from)
	wait[wire.Done](t, h, &from)
	line := out.String()
	if !strings.Contains(line, "HTTP 400") {
		t.Fatalf("no error logged: %q", line)
	}
	for n := 4; n <= len(key); n++ {
		for i := 0; i+n <= len(key); i++ {
			if strings.Contains(line, key[i:i+n]) {
				t.Fatalf("log %q holds %q", line, key[i:i+n])
			}
		}
	}
	if strings.Contains(line, "sk-") {
		t.Fatalf("log %q holds an sk- token", line)
	}
}
