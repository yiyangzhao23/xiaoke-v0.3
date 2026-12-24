package provider

import (
	"context"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestFailuresAreClassifiedAndOnlyTransientOnesRetried(t *testing.T) {
	for status, want := range map[int]struct {
		kind  Kind
		tries int
	}{401: {KindAuth, 1}, 404: {KindModel, 1}, 402: {KindMoney, 1}, 400: {KindRequest, 1}, 429: {KindRate, 2}, 503: {KindServer, 2}} {
		c, m := serve(t, func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(status); io.WriteString(w, fakeKey) })
		_, err := c.Transcribe(context.Background(), wav())
		if kindOf(err) != want.kind || m.asked != want.tries {
			t.Errorf("%d: %v after %d tries", status, err, m.asked)
		}
		if e := err.(*Error); strings.Contains(e.Log(), "0123") {
			t.Error("key in log")
		}
	}
}

// A request that is broken off is asked about afterwards, also when it was
// broken off before the head of its answer had come.
func TestABrokenOffRequestTellsItsPrice(t *testing.T) {
	for _, early := range []bool{true, false} {
		begun := make(chan bool, 1)
		c, _ := serve(t, func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path == "/v1/generation" {
				io.WriteString(w, `{"data":{"id":"`+r.URL.Query().Get("id")+`","total_cost":0.0007}}`)
				return
			}
			io.Copy(io.Discard, r.Body)
			if early {
				begun <- true
				time.Sleep(100 * time.Millisecond)
			}
			w.Header().Set(numbered, "gen-1")
			w.(http.Flusher).Flush()
			if !early {
				begun <- true
			}
			<-r.Context().Done()
		})
		c.Talk.Service = Account
		paid := make(chan float64, 1)
		c.Meter = settles(func(cost float64, known bool) {
			if known {
				paid <- cost
			}
		})
		ctx, cancel := context.WithCancel(context.Background())
		go func() { <-begun; cancel() }()
		if _, err := c.Converse(ctx, c.Talk, "", nil, nil, Heard{}); kindOf(err) != KindCanceled {
			t.Fatal(err)
		}
		select {
		case cost := <-paid:
			if cost != 0.0007 {
				t.Error(cost)
			}
		case <-time.After(5 * time.Second):
			t.Error("its price was never told, early: ", early)
		}
	}
}

// The key's own limit, a model that the account may not use, and words that a
// filter stopped all come as 403.
func TestWhyARequestIsForbidden(t *testing.T) {
	for body, want := range map[string]Kind{
		`{"error":{"code":403,"metadata":{"limit_source":"openrouter_key_limit"}}}`: KindMoney,
		`{"error":{"code":403,"message":"not allowed"}}`:                            KindModel,
		`{"error":{"metadata":{"flagged_input":"x"}}}`:                              KindRequest,
	} {
		c, _ := serve(t, func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(403); io.WriteString(w, body) })
		_, err := c.Transcribe(context.Background(), wav())
		if e := err.(*Error); e.Kind != want || (e.Model != "") != (want == KindModel) {
			t.Errorf("%s: %+v", body, e)
		}
	}
}

func TestCapStopsTheRequest(t *testing.T) {
	sent := false
	c, m := serve(t, func(w http.ResponseWriter, r *http.Request) { sent = true })
	m.refuse = true
	if _, err := c.Transcribe(context.Background(), wav()); kindOf(err) != KindBudget || sent {
		t.Fatal(err, sent)
	}
}

func TestStopEndsTheRequest(t *testing.T) {
	c, _ := serve(t, func(w http.ResponseWriter, r *http.Request) {
		io.Copy(io.Discard, r.Body) // the server notices a leaving client only after this
		<-r.Context().Done()
	})
	ctx, cancel := context.WithCancel(context.Background())
	time.AfterFunc(50*time.Millisecond, cancel)
	if _, err := c.Transcribe(ctx, wav()); kindOf(err) != KindCanceled {
		t.Fatal(err)
	}
	c.FirstByte = 30 * time.Millisecond
	if _, err := c.Transcribe(context.Background(), wav()); kindOf(err) != KindTimeout {
		t.Fatal(err)
	}
}
