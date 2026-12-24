// Package account signs the user in at the model service in their own
// browser (OAuth with PKCE) and hands back a key that they can limit and
// revoke there. 小可 never sees the password. The key is kept by
// internal/keystore, not here.
package account

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"sync"
	"time"
)

// Why a sign-in gave no key.
var (
	// ErrStale: the answer belongs to no open sign-in, or came too late.
	ErrStale = errors.New("sign-in is no longer open")
	// ErrDeclined: the user said no, or the service refused the code.
	ErrDeclined = errors.New("sign-in was declined")
	// ErrUnreachable: the service could not be asked. The code was not
	// known to be used, but the user has to start again.
	ErrUnreachable = errors.New("sign-in service unreachable")
)

const lifetime = 10 * time.Minute // how long the service keeps a code

// SignIn holds at most one open attempt; starting again replaces it.
type SignIn struct {
	Page     string // where the user signs in
	Exchange string // where the code becomes a key
	Label    string // the key's name in the user's own list
	HTTP     *http.Client
	Now      func() time.Time // nil: time.Now

	mu       sync.Mutex
	state    string
	verifier string
	opened   time.Time
}

// OpenRouter is the service offered first.
func OpenRouter() *SignIn {
	return &SignIn{Page: "https://openrouter.ai/auth", Exchange: "https://openrouter.ai/api/v1/auth/keys", Label: "小可"}
}

func (s *SignIn) now() time.Time {
	if s.Now != nil {
		return s.Now()
	}
	return time.Now()
}

func random() string {
	b := make([]byte, 32)
	rand.Read(b) // never fails
	return base64.RawURLEncoding.EncodeToString(b)
}

// Start opens an attempt and returns the address to show in the browser.
// Limit is the spending limit suggested for the key, in dollars; the user
// can change it on the service's page. Zero suggests none.
func (s *SignIn) Start(callback string, limit float64) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.state, s.verifier, s.opened = random(), random(), s.now()
	sum := sha256.Sum256([]byte(s.verifier))
	q := url.Values{
		"callback_url":          {callback},
		"code_challenge":        {base64.RawURLEncoding.EncodeToString(sum[:])},
		"code_challenge_method": {"S256"},
		"state":                 {s.state},
		"key_label":             {s.Label},
	}
	if limit > 0 {
		q.Set("limit", strconv.FormatFloat(limit, 'f', -1, 64))
	}
	return s.Page + "?" + q.Encode()
}

// Cancel closes the open attempt, so a late answer does nothing.
func (s *SignIn) Cancel() {
	s.mu.Lock()
	s.state, s.verifier = "", ""
	s.mu.Unlock()
}

// Finish takes the answer the browser brought back and returns the key. An
// attempt can be answered once; a wrong state leaves it open, so another
// page cannot close it.
func (s *SignIn) Finish(ctx context.Context, answer url.Values) (string, error) {
	s.mu.Lock()
	ok := s.state != "" && subtle.ConstantTimeCompare([]byte(s.state), []byte(answer.Get("state"))) == 1
	if !ok {
		s.mu.Unlock()
		return "", ErrStale
	}
	verifier, late := s.verifier, s.now().Sub(s.opened) > lifetime
	s.state, s.verifier = "", ""
	s.mu.Unlock()
	if late {
		return "", ErrStale
	}
	code := answer.Get("code")
	if code == "" {
		return "", ErrDeclined
	}
	return s.exchange(ctx, code, verifier)
}

// exchange gives the code and its proof to the service, for the key.
func (s *SignIn) exchange(ctx context.Context, code, verifier string) (string, error) {
	body, _ := json.Marshal(map[string]string{"code": code, "code_verifier": verifier, "code_challenge_method": "S256"})
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.Exchange, bytes.NewReader(body))
	if err != nil {
		return "", ErrUnreachable
	}
	req.Header.Set("Content-Type", "application/json")
	client := s.HTTP
	if client == nil {
		client = http.DefaultClient
	}
	resp, err := client.Do(req)
	if err != nil {
		return "", ErrUnreachable
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 500 || resp.StatusCode == http.StatusTooManyRequests {
		return "", ErrUnreachable
	}
	if resp.StatusCode != http.StatusOK {
		return "", ErrDeclined
	}
	var got struct {
		Key string `json:"key"`
	}
	if json.NewDecoder(io.LimitReader(resp.Body, 16<<10)).Decode(&got) != nil || got.Key == "" {
		return "", ErrUnreachable
	}
	return got.Key, nil
}
