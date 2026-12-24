package server

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"xiaoke/internal/provider"
	"xiaoke/internal/settings"
)

// other is somebody else's service, which notes the keys it is shown.
func other(t *testing.T) (*httptest.Server, func() []string) {
	var mu sync.Mutex
	var keys []string
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		keys = append(keys, r.Header.Get("Authorization"))
		mu.Unlock()
		switch r.URL.Path {
		case "/v1/chat/completions":
			var in struct{ Model string }
			json.NewDecoder(r.Body).Decode(&in)
			if in.Model != "good" {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			io.WriteString(w, `data: {"choices":[{"delta":{"content":"蓝色"}}]}`+"\n\ndata: [DONE]\n\n")
		case "/v1/audio/transcriptions":
			f, _, err := r.FormFile("file")
			if err != nil || r.FormValue("model") != "ears" {
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			b, _ := io.ReadAll(f)
			if string(b[:4]) == "RIFF" {
				io.WriteString(w, `{"text":""}`)
			}
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(s.Close)
	return s, func() []string { mu.Lock(); defer mu.Unlock(); return append([]string(nil), keys...) }
}

func TestOtherServicesAreTriedBeforeTheyAreTaken(t *testing.T) {
	svc, shown := other(t)
	s, call, _ := opened(t, func(s *Server) {
		s.Keys.Set(testKey)
		s.Models = &settings.Models{File: filepath.Join(filepath.Dir(s.Chosen.File), "models.json"), Keys: s.Keys}
	})
	const typed = "sk-another-service-123"
	put := func(body string) (int, string) {
		r := call("PUT", "/api/slots", strings.ReplaceAll(body, "ADDR", svc.URL+"/v1"))
		b, _ := io.ReadAll(r.Body)
		return r.StatusCode, string(b)
	}
	if code, why := put(`{"chat":{"own":true,"address":"ADDR","model":"bad","key":"` + typed + `"}}`); code != 422 || !strings.Contains(why, `"chat"`) || changed(s) {
		t.Fatal("took a service that did not answer", code, why)
	}
	if _, err := s.Keys.For("chat").Key(); err == nil {
		t.Error("kept the key of a service that did not answer")
	}
	if code, why := put(`{"chat":{"own":true,"address":"ADDR","model":"good","key":"` + typed + `"},"hear":{"own":true,"address":"ADDR","model":"ears"}}`); code != 200 {
		t.Fatal(code, why)
	}
	c := s.Models.Client()
	if c.See.ID != "good" || c.Talk.ID != "good" || c.Play.ID != "good" || c.Hear.ID != "ears" || c.Voice.Base != provider.OpenRouter {
		t.Error("the wrong roles changed")
	}
	if key, _ := c.Talk.Key(); key != typed {
		t.Error("the typed key is not in use")
	}
	if key, _ := c.Voice.Key(); key != testKey {
		t.Error("the voice has lost the account's key")
	}
	for _, k := range shown() {
		if strings.Contains(k, testKey) {
			t.Fatal("the account's key went to another service")
		}
	}
	// Neither the page nor the settings file ever holds a key.
	all, _ := io.ReadAll(call("GET", "/api/settings", "").Body)
	file, _ := os.ReadFile(s.Models.File)
	if strings.Contains(string(all)+string(file), typed) {
		t.Error("the key can be read")
	}
	if r := call("PUT", "/api/voices/own-voice", ""); r.StatusCode != 400 {
		t.Error("a voice that is not on offer", r.StatusCode)
	}
	// Another voice changes that line and no other.
	if r := call("PUT", "/api/voices/clear", ""); r.StatusCode != 204 {
		t.Error(r.StatusCode)
	}
	if again := (&settings.Models{File: s.Models.File, Keys: s.Keys}).Client(); again.Voice.Name != "clear" || again.See.ID != "good" {
		t.Error("not what was chosen, after a new start:", again.Voice.Name, again.See.ID)
	}
	if code, _ := put(`{}`); code != 200 || s.Models.Client().See.ID == "good" || s.Models.Client().Voice.Name != "clear" {
		t.Error("not back to automatic")
	}
	if _, err := s.Keys.For("chat").Key(); err == nil {
		t.Error("the key stayed without a use")
	}
	for _, bad := range []string{"http://example.com/v1", "example.com", "file:///etc/passwd", "https://me:pw@example.com"} {
		if provider.CheckAddress(bad) == nil {
			t.Error("accepted", bad)
		}
	}
}

func changed(s *Server) bool { _, err := os.Stat(s.Models.File); return err == nil }
