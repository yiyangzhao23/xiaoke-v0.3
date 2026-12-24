package server

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestLaunchTokenCookieHostAndOrigin(t *testing.T) {
	s, ts, host := serve(t)
	base := ts.URL
	if r := request(t, "GET", base+"/", host, "", "", nil); r.StatusCode != 401 {
		t.Fatal("no cookie", r.StatusCode)
	}
	if r := request(t, "GET", base+"/?t=wrong", host, "", "", nil); r.StatusCode != 401 {
		t.Fatal("wrong token", r.StatusCode)
	}
	old, link := s.NewLink(), base+"/?t="+s.NewLink()
	if r := request(t, "GET", base+"/?t="+old, host, "", "", nil); r.StatusCode != 401 {
		t.Fatal("a new link must end the one before", r.StatusCode)
	}
	r := request(t, "GET", link, host, "", "", nil)
	cookie := r.Header.Get("Set-Cookie")
	if r.StatusCode != 303 || !strings.Contains(cookie, "HttpOnly") || !strings.Contains(cookie, "SameSite=Strict") {
		t.Fatal("exchange", r.StatusCode, cookie)
	}
	cookie = strings.Split(cookie, ";")[0]
	if r := request(t, "GET", base+"/", host, "", cookie, nil); r.StatusCode != 200 {
		t.Fatal("page", r.StatusCode)
	}
	// The launch token is one-time: a second exchange gets no cookie.
	if r := request(t, "GET", link, host, "", "", nil); r.StatusCode != 401 || r.Header.Get("Set-Cookie") != "" {
		t.Fatal("second exchange", r.StatusCode)
	}
	// The browser that holds the session may reopen the launch link.
	if r := request(t, "GET", link, host, "", cookie, nil); r.StatusCode != 303 || r.Header.Get("Set-Cookie") != "" {
		t.Fatal("reopen with cookie", r.StatusCode)
	}
	if r := request(t, "GET", base+"/api/settings", host, "", cookie, nil); r.StatusCode != 200 {
		t.Fatal("session after reuse", r.StatusCode)
	}
	// DNS rebinding: any other Host is refused, even with the cookie.
	for _, h := range []string{"evil.example:" + strconv.Itoa(s.Port), "127.0.0.1:1", "127.0.0.1"} {
		if r := request(t, "GET", base+"/", h, "", cookie, nil); r.StatusCode != 421 {
			t.Fatal("host", h, r.StatusCode)
		}
	}
	if r := request(t, "GET", base+"/", "localhost:"+strconv.Itoa(s.Port), "", cookie, nil); r.StatusCode != 200 {
		t.Fatal("localhost", r.StatusCode)
	}
	// A write needs the page's Origin.
	for _, o := range []string{"", "http://evil.example", "http://127.0.0.1:1", "null"} {
		if r := request(t, "DELETE", base+"/api/key", host, o, cookie, nil); r.StatusCode != 403 {
			t.Fatal("origin", o, r.StatusCode)
		}
	}
	// A cross-origin GET is refused too.
	if r := request(t, "GET", base+"/api/settings", host, "http://evil.example", cookie, nil); r.StatusCode != 403 {
		t.Fatal("cross-origin read", r.StatusCode)
	}
}

func TestVoiceSocketNeedsCookieAndOrigin(t *testing.T) {
	s, ts, host := serve(t)
	cookie := strings.Split(request(t, "GET", ts.URL+"/?t="+s.NewLink(), host, "", "", nil).Header.Get("Set-Cookie"), ";")[0]
	url := "ws://" + host + "/api/voice"
	dial := func(origin, cookie string) (*websocket.Conn, int) {
		h := http.Header{}
		if origin != "" {
			h.Set("Origin", origin)
		}
		if cookie != "" {
			h.Set("Cookie", cookie)
		}
		c, r, err := websocket.DefaultDialer.Dial(url, h)
		if err != nil {
			return nil, r.StatusCode
		}
		return c, 101
	}
	if _, code := dial("", cookie); code != 403 {
		t.Fatal("no origin", code)
	}
	if _, code := dial("http://evil.example", cookie); code != 403 {
		t.Fatal("foreign origin", code)
	}
	if _, code := dial("http://"+host, ""); code != 401 {
		t.Fatal("no cookie", code)
	}
	c, code := dial("http://"+host, cookie)
	if code != 101 {
		t.Fatal("dial", code)
	}
	defer c.Close()
	var m map[string]any
	if c.ReadJSON(&m) != nil || m["type"] != "state" {
		t.Fatal(m)
	}
	// One page at a time.
	if _, code := dial("http://"+host, cookie); code != 409 {
		t.Fatal("second page", code)
	}
}

func TestAnotherWindowTakesHerOver(t *testing.T) {
	s, call, dial := opened(t, nil)
	first, _ := dial("")
	if first == nil {
		t.Fatal("no connection")
	}
	var st struct{ Busy bool }
	json.NewDecoder(call("GET", "/api/settings", "").Body).Decode(&st)
	if _, code := dial(""); code != http.StatusConflict || !st.Busy {
		t.Fatal("two windows at once", code, st)
	}
	second, code := dial("?take=1")
	if second == nil {
		t.Fatal(code)
	}
	for {
		if _, _, err := first.ReadMessage(); err != nil {
			if !websocket.IsCloseError(err, goneOn) {
				t.Error("the first window was not told:", err)
			}
			break
		}
	}
	if _, _, err := second.ReadMessage(); err != nil || s.Idle() != 0 {
		t.Error(err, s.Idle())
	}
	second.Close()
	for i := 0; s.Idle() == 0; i++ {
		if i > 100 {
			t.Fatal("still counted as open")
		}
		time.Sleep(10 * time.Millisecond)
	}
}
