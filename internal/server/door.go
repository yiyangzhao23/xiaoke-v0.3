package server

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"net/http"
	"strconv"
	"strings"
	"sync"
)

// door is what lets a browser in. A launch token in the first address becomes a
// cookie that no script can read. Every request needs that cookie and an exact
// loopback host, and for anything but a plain GET the page's own Origin.
type door struct {
	once   sync.Once
	cookie string
	mu     sync.Mutex
	token  string // the launch token that may be exchanged once, or ""
}

const cookieName = "xiaoke"

const oldLink = "这个地址只能打开一次，已经用过了。请再打开一次小可，她会在新窗口里回来。"

func randomToken() string {
	var b [32]byte
	if _, err := rand.Read(b[:]); err != nil {
		panic(err)
	}
	return base64.RawURLEncoding.EncodeToString(b[:])
}

// NewLink returns a fresh launch token. It opens her page once, and the one
// before it opens nothing any more.
func (s *Server) NewLink() string {
	s.door.mu.Lock()
	defer s.door.mu.Unlock()
	s.door.token = randomToken()
	return s.door.token
}

// takes says whether this is the launch token, which is good for one time.
func (d *door) takes(token string) bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	good := d.token != "" && equal(token, d.token)
	if good {
		d.token = ""
	}
	return good
}

func (s *Server) hosts() []string {
	p := strconv.Itoa(s.Port)
	return []string{"127.0.0.1:" + p, "localhost:" + p, "[::1]:" + p}
}

func (s *Server) hostOK(r *http.Request) bool {
	for _, h := range s.hosts() {
		if r.Host == h {
			return true
		}
	}
	return false
}

func (s *Server) originOK(r *http.Request) bool {
	o := r.Header.Get("Origin")
	for _, h := range s.hosts() {
		if o == "http://"+h {
			return true
		}
	}
	return false
}

func equal(a, b string) bool {
	return len(a) == len(b) && subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

func (s *Server) authed(r *http.Request) bool {
	c, err := r.Cookie(cookieName)
	return err == nil && equal(c.Value, s.door.cookie)
}

// guarded lets only her own page reach what is behind it.
func (s *Server) guarded(next http.Handler) http.Handler {
	s.door.once.Do(func() { s.door.cookie = randomToken() })
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		limits(w.Header(), r)
		if !s.hostOK(r) {
			problem(w, http.StatusMisdirectedRequest, "host")
			return
		}
		if (r.Header.Get("Origin") != "" || r.Method != http.MethodGet) && !s.originOK(r) {
			problem(w, http.StatusForbidden, "origin")
			return
		}
		if t := r.URL.Query().Get("t"); t != "" && r.Method == http.MethodGet && r.URL.Path == "/" {
			s.enter(w, r, t)
			return
		}
		if s.SignIn != nil && r.Method == http.MethodGet && r.URL.Path == signInPath {
			s.signInBack(w, r)
			return
		}
		if !s.authed(r) {
			problem(w, http.StatusUnauthorized, oldLink)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// limits are what the browser holds every page from here to.
func limits(h http.Header, r *http.Request) {
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Referrer-Policy", "no-referrer")
	h.Set("X-Frame-Options", "DENY")
	h.Set("Cache-Control", "no-store")
	h.Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob: ws://"+r.Host+"; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
	// Where a program runs that a model wrote (page/src/avatar/sealed.ts): it can
	// load nothing and reach nobody.
	if strings.HasPrefix(r.URL.Path, "/assets/sealed-") {
		h.Set("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-eval'; frame-ancestors 'none'")
	}
}

// enter exchanges a launch token for the cookie.
func (s *Server) enter(w http.ResponseWriter, r *http.Request, token string) {
	home := "/"
	if r.URL.Query().Has("debug") { // the developer's panel
		home = "/?debug"
	}
	// A browser that already holds the session cookie just goes on.
	if !s.authed(r) {
		if !s.door.takes(token) {
			problem(w, http.StatusUnauthorized, oldLink)
			return
		}
		http.SetCookie(w, &http.Cookie{Name: cookieName, Value: s.door.cookie, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode})
	}
	http.Redirect(w, r, home, http.StatusSeeOther)
}
