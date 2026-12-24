package account

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
	"time"
)

// service is a stand-in that checks the PKCE proof the way the real one does.
func service(t *testing.T, challenge *string, status int) *httptest.Server {
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if status != 0 {
			w.WriteHeader(status)
			return
		}
		var got struct {
			Code     string `json:"code"`
			Verifier string `json:"code_verifier"`
		}
		json.NewDecoder(r.Body).Decode(&got)
		sum := sha256.Sum256([]byte(got.Verifier))
		if got.Code != "good" || base64.RawURLEncoding.EncodeToString(sum[:]) != *challenge {
			w.WriteHeader(http.StatusForbidden)
			return
		}
		json.NewEncoder(w).Encode(map[string]string{"key": "the-new-key"})
	}))
	t.Cleanup(s.Close)
	return s
}

func open(t *testing.T, s *SignIn) url.Values {
	u, err := url.Parse(s.Start("http://localhost:17860/signin", 5))
	if err != nil {
		t.Fatal(err)
	}
	return u.Query()
}

func TestSignInWorksOnceAndOnlyWithItsOwnProof(t *testing.T) {
	var challenge string
	s := OpenRouter()
	s.Exchange = service(t, &challenge, 0).URL
	q := open(t, s)
	challenge = q.Get("code_challenge")
	ctx := context.Background()

	if _, err := s.Finish(ctx, url.Values{"state": {"someone else's"}, "code": {"good"}}); !errors.Is(err, ErrStale) {
		t.Fatal(err)
	}
	answer := url.Values{"state": {q.Get("state")}, "code": {"good"}}
	if key, err := s.Finish(ctx, answer); err != nil || key != "the-new-key" {
		t.Fatal("a stranger's answer must not close the attempt: ", err)
	}
	if _, err := s.Finish(ctx, answer); !errors.Is(err, ErrStale) {
		t.Fatal("answered twice: ", err)
	}
}

func TestSignInThatDoesNotEndInAKey(t *testing.T) {
	var challenge string
	ctx := context.Background()
	s := OpenRouter()
	s.Exchange = service(t, &challenge, 0).URL

	q := open(t, s)
	if _, err := s.Finish(ctx, url.Values{"state": {q.Get("state")}}); !errors.Is(err, ErrDeclined) {
		t.Error("declined: ", err)
	}
	first := open(t, s)
	open(t, s)
	if _, err := s.Finish(ctx, url.Values{"state": {first.Get("state")}, "code": {"good"}}); !errors.Is(err, ErrStale) {
		t.Error("replaced: ", err)
	}
	q = open(t, s)
	s.Cancel()
	if _, err := s.Finish(ctx, url.Values{"state": {q.Get("state")}, "code": {"good"}}); !errors.Is(err, ErrStale) {
		t.Error("cancelled: ", err)
	}
	now := time.Now()
	s.Now = func() time.Time { return now }
	q = open(t, s)
	now = now.Add(11 * time.Minute)
	if _, err := s.Finish(ctx, url.Values{"state": {q.Get("state")}, "code": {"good"}}); !errors.Is(err, ErrStale) {
		t.Error("too late: ", err)
	}
	s.Exchange = service(t, &challenge, 503).URL
	q = open(t, s)
	if _, err := s.Finish(ctx, url.Values{"state": {q.Get("state")}, "code": {"good"}}); !errors.Is(err, ErrUnreachable) {
		t.Error("service down: ", err)
	}
}
