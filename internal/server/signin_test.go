package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"xiaoke/internal/account"
)

// The whole sign-in against a stand-in service: started from the page,
// answered in a tab that has no cookie, and stored.
func TestSignInFromPageToStore(t *testing.T) {
	const key = "stand-in-key-0123456789"
	service := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]string{"key": key})
	}))
	defer service.Close()
	s, ts, host := serve(t)
	s.SignIn = &account.SignIn{Page: "http://service/auth", Exchange: service.URL}
	ts.Config.Handler = s.Handler()
	origin := "http://" + host
	cookie, _, _ := strings.Cut(request(t, "GET", ts.URL+"/?t="+s.NewLink(), host, "", "", nil).Header.Get("Set-Cookie"), ";")

	if r := request(t, "POST", ts.URL+"/api/signin", host, origin, "", nil); r.StatusCode != http.StatusUnauthorized {
		t.Fatal("started without the session: ", r.StatusCode)
	}
	begin := func() url.Values {
		var out struct{ URL string }
		r := request(t, "POST", ts.URL+"/api/signin", host, origin, cookie, nil)
		if err := json.NewDecoder(r.Body).Decode(&out); err != nil {
			t.Fatal(err)
		}
		u, _ := url.Parse(out.URL)
		return u.Query()
	}
	how := func() string {
		var out struct{ SignIn string }
		json.NewDecoder(request(t, "GET", ts.URL+"/api/settings", host, "", cookie, nil).Body).Decode(&out)
		return out.SignIn
	}
	back := func(q url.Values) string {
		r := request(t, "GET", ts.URL+signInPath+"?"+q.Encode(), host, "", "", nil)
		if r.StatusCode != http.StatusSeeOther {
			t.Fatal(r.StatusCode)
		}
		return r.Header.Get("Location")
	}

	q := begin()
	callback, err := url.Parse(q.Get("callback_url"))
	if err != nil || callback.Path != signInPath || callback.Port() != strings.Split(host, ":")[1] {
		t.Fatal("wrong way back: ", q)
	}
	back(url.Values{"state": {"a stranger's"}, "code": {"x"}})
	if _, err := s.Keys.Key(); err == nil || how() != "waiting" {
		t.Fatal("a stranger's answer changed something")
	}
	to := back(url.Values{"state": {q.Get("state")}, "code": {"the-code"}})
	if u, _ := url.Parse(to); u.Query().Has("code") || u.Query().Has("state") {
		t.Fatal("the code stays in the browser's history: ", to)
	}
	if got, err := s.Keys.Key(); err != nil || got != key || how() != "in" {
		t.Fatal("not stored: ", err, how())
	}
	if r := request(t, "GET", ts.URL+to, host, "", "", nil); r.StatusCode != http.StatusOK {
		t.Fatal("no last page: ", r.StatusCode)
	}

	q = begin()
	back(url.Values{"state": {q.Get("state")}})
	if got, _ := s.Keys.Key(); got != key || how() != "declined" {
		t.Fatal("saying no must leave the old key: ", how())
	}
}
