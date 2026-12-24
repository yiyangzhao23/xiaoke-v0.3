package server

import (
	"context"
	"errors"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"xiaoke/internal/talk"
	"xiaoke/internal/wire"
)

// seat is the place of the one page that she talks with.
type seat struct {
	busy  sync.Mutex // held by the page that has it
	mu    sync.Mutex // guards what follows
	live  *websocket.Conn
	alone time.Time // since when no page is connected
}

// goneOn is the code that closes the socket of a page she has left for another.
const goneOn = 4001

func (s *seat) taken() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.live != nil
}

// empty is how long nobody has had the seat; 0 while somebody has, or while
// something else keeps her here.
func (s *seat) empty(kept bool) time.Duration {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.live != nil || kept {
		s.alone = time.Time{}
		return 0
	}
	if s.alone.IsZero() {
		s.alone = time.Now()
	}
	return time.Since(s.alone)
}

// take gives the seat, or says that another page has it. With away that one has
// to go, and is told so.
func (s *seat) take(away bool) bool {
	if s.busy.TryLock() {
		return true
	}
	if !away {
		return false
	}
	s.mu.Lock()
	if s.live != nil {
		_ = s.live.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(goneOn, ""), time.Now().Add(time.Second))
		s.live.Close()
	}
	s.mu.Unlock()
	s.busy.Lock()
	return true
}

// connect makes the socket. Whoever hears that this page is open finds it so:
// nobody asks in between.
func (s *seat) connect(up func() (*websocket.Conn, error)) (*websocket.Conn, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	ws, err := up()
	if err == nil {
		s.live = ws
	}
	return ws, err
}

func (s *seat) leave() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.live = nil
}

// voice is the socket over which the player talks with her, to its end.
func (s *Server) voice(w http.ResponseWriter, r *http.Request) {
	// A socket needs the page's Origin, although it begins with a GET.
	if !s.originOK(r) {
		problem(w, http.StatusForbidden, "origin")
		return
	}
	if !s.seat.take(r.URL.Query().Get("take") != "") {
		problem(w, http.StatusConflict, "小可已在另一个页面里打开。")
		return
	}
	defer s.seat.busy.Unlock()
	ws, err := s.seat.connect(func() (*websocket.Conn, error) {
		up := websocket.Upgrader{CheckOrigin: s.originOK}
		return up.Upgrade(w, r, nil)
	})
	if err != nil {
		return
	}
	defer ws.Close()
	defer s.seat.leave()
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()
	in := make(chan talk.Inbound, 64)
	go receive(ctx, ws, in)
	s.prepare()
	s.conversation(ws).Run(ctx, in)
}

func (s *Server) conversation(ws *websocket.Conn) *talk.Conversation {
	c := &talk.Conversation{Parts: s.Parts, Out: link{ws}}
	if s.Spent != nil && s.Chosen != nil {
		c.Spent = func() float64 { return s.Spent().Hour / s.Chosen.Get().HourCap }
	}
	if s.Chosen != nil && s.Models != nil && s.Models.Offers() {
		c.MayTell = s.Chosen.MayTell
	}
	return c
}

// receive hands on what the page says until the socket ends.
func receive(ctx context.Context, ws *websocket.Conn, in chan<- talk.Inbound) {
	defer close(in)
	ws.SetReadLimit(1 << 20)
	for {
		kind, data, err := ws.ReadMessage()
		if err != nil {
			return
		}
		var m talk.Inbound
		if kind == websocket.BinaryMessage {
			m.Raw = data
		} else if m.Msg, err = wire.Read(data); errors.Is(err, wire.ErrUnknown) {
			continue
		} else if err != nil {
			return
		}
		select {
		case in <- m:
		case <-ctx.Done():
			return
		}
	}
}

// link is the way back to the page.
type link struct{ ws *websocket.Conn }

// Say tells the page something.
func (l link) Say(m wire.Message) error {
	b, err := wire.Encode(m)
	if err != nil {
		return err
	}
	return l.ws.WriteMessage(websocket.TextMessage, b)
}

// Binary sends it sound.
func (l link) Binary(b []byte) error { return l.ws.WriteMessage(websocket.BinaryMessage, b) }
