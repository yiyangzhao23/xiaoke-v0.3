package server

import (
	"errors"
	"html"
	"io"
	"net/http"
	"strconv"
	"sync"

	"xiaoke/internal/account"
	"xiaoke/internal/wire"
)

// Sign-in runs in a tab of the user's browser, away from 小可's page. The
// service sends that tab back to /signin here, which cannot carry the
// session cookie because it comes from another site; the one-time state in
// it takes the cookie's place. The key goes from the service to the store
// and never to a page.

const signInPath = "/signin"

// suggested is the spending limit filled in on the service's page.
const suggested = 5

// signing is how the last sign-in went.
type signing struct {
	mu  sync.Mutex
	how wire.SignIn
}

func (s *signing) goes(how wire.SignIn) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.how = how
}

func (s *signing) went() wire.SignIn {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.how
}

func (s *Server) signInStart(w http.ResponseWriter, r *http.Request) {
	s.signing.goes(wire.Waiting)
	reply(w, http.StatusOK, wire.SignInAt{
		URL: s.SignIn.Start("http://localhost:"+strconv.Itoa(s.Port)+signInPath, suggested)})
}

func (s *Server) signInCancel(w http.ResponseWriter, r *http.Request) {
	s.SignIn.Cancel()
	s.signing.goes(wire.NoSignIn)
	done(w)
}

// signInBack takes the service's answer, then moves the tab to an address
// without the code in it.
func (s *Server) signInBack(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	if how := q.Get("done"); how != "" {
		lastPage(w, wire.SignIn(how))
		return
	}
	key, err := s.SignIn.Finish(r.Context(), q)
	how := wire.In
	switch {
	case errors.Is(err, account.ErrStale):
		how = wire.Stale
	case errors.Is(err, account.ErrDeclined):
		how = wire.Declined
	case err != nil:
		how = wire.Unreachable
	default:
		if _, err := s.Keys.Set(key); err != nil {
			how = wire.Unsaved
		}
		s.prepare()
	}
	// A stranger's or an old answer says nothing about the open attempt.
	if how != wire.Stale {
		s.signing.goes(how)
	}
	http.Redirect(w, r, signInPath+"?done="+string(how), http.StatusSeeOther)
}

// lastPage is what the tab shows when the sign-in is over.
func lastPage(w http.ResponseWriter, how wire.SignIn) {
	title, text := "没登录成", "回到小可，再试一次。"
	switch how {
	case wire.In:
		title, text = "登录好了", "可以关掉这个标签页，回到小可。"
	case wire.Stale:
		text = "这次登录已经过期，或者已经用过了。回到小可，再点一次登录。"
	case wire.Declined:
		text = "你没有同意，或者对方没有接受。什么都没有改变。"
	case wire.Unreachable:
		text = "连不上登录服务。检查一下网络，回到小可再试一次。"
	case wire.Unsaved:
		text = "登录成功了，但这台电脑没能把它保存下来。回到小可再试一次。"
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	io.WriteString(w, `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>小可</title>`+
		`<body style="font:18px/1.8 -apple-system,'PingFang SC','Microsoft YaHei',sans-serif;display:grid;place-content:center;min-height:90vh;text-align:center;color:#23344f;background:#f6f1e7"><h1>`+
		html.EscapeString(title)+`</h1><p>`+html.EscapeString(text)+`</p>`)
}
