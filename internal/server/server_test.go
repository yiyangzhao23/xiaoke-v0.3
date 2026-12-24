package server

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/gorilla/websocket"
	"github.com/zalando/go-keyring"
	"xiaoke/internal/keystore"
	"xiaoke/internal/mind"
	"xiaoke/internal/provider"
	"xiaoke/internal/settings"
	"xiaoke/internal/talk"
	"xiaoke/internal/tool"
)

// nobody has a mind that is never asked, and no voice.
func nobody() talk.Parts {
	silent := mind.Model{Name: func() string { return "nobody" },
		Ask: func(context.Context, string, []any, []tool.Tool, provider.Heard) (provider.Reply, error) {
			return provider.Reply{}, errors.New("nobody is there")
		}}
	return talk.Parts{Minds: talk.Minds{Quick: silent, See: silent,
		Attention: func(context.Context, string, string, ...mind.Matter) (provider.Decision, error) {
			return provider.Decision{}, nil
		}}}
}

const testKey = "sk-test-0123456789abcdef"

func serve(t *testing.T) (*Server, *httptest.Server, string) {
	keyring.MockInitWithError(errors.New("no keychain"))
	l, port, err := Listen(0)
	if err != nil {
		t.Fatal(err)
	}
	s := &Server{Port: port, Keys: &keystore.Store{File: filepath.Join(t.TempDir(), "k")},
		Static: fstest.MapFS{"index.html": {Data: []byte("<!doctype html>小可")}}, Parts: nobody()}
	ts := httptest.NewUnstartedServer(s.Handler())
	ts.Listener.Close()
	ts.Listener = l
	ts.Start()
	t.Cleanup(ts.Close)
	return s, ts, "127.0.0.1:" + strconv.Itoa(port)
}

func request(t *testing.T, method, url, host, origin, cookie string, body io.Reader) *http.Response {
	req, _ := http.NewRequest(method, url, body)
	req.Host = host
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	if cookie != "" {
		req.Header.Set("Cookie", cookie)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	c := &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	resp, err := c.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { resp.Body.Close() })
	return resp
}

// opened returns a way to call the server as its page.
func opened(t *testing.T, change func(*Server)) (*Server, func(method, path, body string) *http.Response, func(query string) (*websocket.Conn, int)) {
	s, ts, host := serve(t)
	dir := t.TempDir()
	s.Chosen = &settings.Chosen{File: filepath.Join(dir, "settings.json")}
	s.OwnAvatar = filepath.Join(dir, "own.vrm")
	if change != nil {
		change(s)
	}
	ts.Config.Handler = s.Handler()
	origin := "http://" + host
	cookie, _, _ := strings.Cut(request(t, "GET", ts.URL+"/?t="+s.NewLink(), host, "", "", nil).Header.Get("Set-Cookie"), ";")
	call := func(method, path, body string) *http.Response {
		var r io.Reader
		if body != "" {
			r = strings.NewReader(body)
		}
		return request(t, method, ts.URL+path, host, origin, cookie, r)
	}
	dial := func(query string) (*websocket.Conn, int) {
		ws, r, err := websocket.DefaultDialer.Dial("ws://"+host+"/api/voice"+query, http.Header{"Cookie": {cookie}, "Origin": {origin}})
		if err != nil {
			return nil, r.StatusCode
		}
		t.Cleanup(func() { ws.Close() })
		return ws, 101
	}
	return s, call, dial
}
