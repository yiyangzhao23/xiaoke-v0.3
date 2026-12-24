// Package server is what the page's address answers, on this computer only. Begin
// with Handler in server.go: it lists every request and the function that
// answers it. What goes to and fro is in internal/wire.
//
//	server.go   what a Server is made with, and the list of requests
//	door.go     who may come in: the one-time link, the cookie, host and origin
//	answers.go  how an answer is written
//	socket.go   the one page she talks with, which goes on to internal/talk
//	choices.go  the settings page: everything that the player has chosen
//	key.go      the key to the service
//	signin.go   signing in at the service, which gives such a key
//	files.go    the large files that are fetched at the first start
//	figure.go   her figure: ours, or the player's own
package server

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"io/fs"
	"net"
	"net/http"
	"strconv"
	"time"

	"xiaoke/internal/account"
	"xiaoke/internal/desktop"
	"xiaoke/internal/keystore"
	"xiaoke/internal/settings"
	"xiaoke/internal/talk"
	"xiaoke/internal/wire"
)

// Server serves one page and its socket. What is nil is not offered.
type Server struct {
	talk.Parts
	Port   int
	Keys   *keystore.Store
	Static fs.FS           // the page
	Files  *Files          // nil: nothing to fetch
	SignIn *account.SignIn // nil: the user can only type a key
	Spent  func() wire.Spent
	Chosen *settings.Chosen
	Models *settings.Models
	// Check asks the service about a key: whether it is good, and what it may
	// still spend, nil without a limit of its own. It may be nil.
	Check     func(ctx context.Context, key string) (left *float64, err error)
	Quit      func()
	OwnAvatar string // where the player's own model is kept

	door    door
	seat    seat
	signing signing
}

// Handler answers every request that the page may make.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/voice", s.voice)
	mux.HandleFunc("GET /api/settings", s.settings)
	mux.HandleFunc("GET /api/key", s.keyLeft)
	mux.HandleFunc("PUT /api/key", s.setKey)
	mux.HandleFunc("DELETE /api/key", s.clearKey)
	mux.HandleFunc("POST /api/system", s.openSystem)
	if s.Chosen != nil {
		mux.HandleFunc("PUT /api/prefs", s.setPrefs)
	}
	if s.Models != nil {
		mux.HandleFunc("PUT /api/slots", s.setSlots)
		mux.HandleFunc("PUT /api/voices/{name}", s.setVoice)
		mux.HandleFunc("PUT /api/learns/{on}", s.setLearns)
	}
	if s.OwnAvatar != "" {
		mux.HandleFunc("PUT /api/avatar", s.setAvatar)
	}
	if s.Quit != nil {
		mux.HandleFunc("POST /api/quit", s.quit)
	}
	if s.SignIn != nil {
		mux.HandleFunc("POST /api/signin", s.signInStart)
		mux.HandleFunc("DELETE /api/signin", s.signInCancel)
	}
	if s.Files != nil {
		mux.HandleFunc("GET /api/files", s.filesState)
		mux.HandleFunc("POST /api/files", s.filesStart)
		mux.HandleFunc("GET /avatar.vrm", s.avatar)
	}
	if _, err := fs.Stat(s.Static, "index.html"); err != nil {
		mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			io.WriteString(w, "页面还没有构建：请先运行 npm run build，再 go build ./cmd/xiaoke。\n")
		})
	} else {
		mux.Handle("GET /", http.FileServerFS(s.Static))
	}
	return s.guarded(mux)
}

// openSystem shows a page of the system's own settings.
func (s *Server) openSystem(w http.ResponseWriter, r *http.Request) {
	if desktop.Settings(r.URL.Query().Get("open")) != nil {
		problem(w, http.StatusNotFound, "请自己打开系统设置。")
		return
	}
	done(w)
}

func (s *Server) quit(w http.ResponseWriter, r *http.Request) {
	done(w)
	time.AfterFunc(200*time.Millisecond, s.Quit) // the page hears the answer first
}

// Idle is how long no page has been connected; 0 while one is, or while a
// download goes on.
func (s *Server) Idle() time.Duration {
	return s.seat.empty(s.Files != nil && s.Files.working())
}

// Listen binds loopback only. Port 0 picks a free port.
func Listen(port int) (net.Listener, int, error) {
	l, err := net.Listen("tcp", net.JoinHostPort("127.0.0.1", strconv.Itoa(port)))
	if err != nil {
		return nil, 0, err
	}
	return l, l.Addr().(*net.TCPAddr).Port, nil
}

// PageVersion tells one build of the page from another.
func PageVersion(page fs.FS) string {
	b, err := fs.ReadFile(page, "index.html") // it names its files by their contents
	if err != nil {
		return ""
	}
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:4])
}
