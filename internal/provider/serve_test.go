// A service, a meter and a sound for the tests of this package.

package provider

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

const fakeKey = "sk-fake-0123456789abcdef"

type meter struct {
	asked  int
	refuse bool
	cost   float64
	known  bool
}

func (m *meter) Allow(string, string, float64) (func(float64, bool), error) {
	if m.refuse {
		return nil, ErrBudget
	}
	m.asked++
	done := false
	return func(c float64, k bool) {
		if !done {
			done, m.cost, m.known = true, c, k
		}
	}, nil
}

func serve(t *testing.T, h http.HandlerFunc) (*Client, *meter) {
	s := httptest.NewServer(h)
	t.Cleanup(s.Close)
	m := &meter{}
	slot := Slot{Model: Model{ID: "some/model", Most: 0.01, Speaker: "x", Limits: map[string]float64{"harm": 0.3}}, Base: s.URL + "/v1", Key: func() (string, error) { return fakeKey, nil }}
	return &Client{Talk: slot, Hear: slot, Voice: slot, Attention: slot, Meter: m}, m
}

func kindOf(err error) Kind {
	var e *Error
	errors.As(err, &e)
	if e == nil {
		return ""
	}
	return e.Kind
}

type settles func(float64, bool)

func (s settles) Allow(string, string, float64) (func(float64, bool), error) { return s, nil }

func wav() []byte { return append([]byte("RIFF"), make([]byte, 60)...) }
