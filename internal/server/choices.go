package server

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"

	"xiaoke/internal/settings"
	"xiaoke/internal/wire"
)

// settings answers with all that the page needs to begin.
func (s *Server) settings(w http.ResponseWriter, r *http.Request) {
	st := s.Keys.Status()
	out := wire.Settings{State: wire.KeyState(st.State), Store: st.Store, SignIn: s.signing.went(), Busy: s.seat.taken()}
	if s.Chosen != nil {
		out.Prefs = s.Chosen.Get()
	}
	if s.Models != nil {
		out.Models = s.Models.Page()
	}
	if s.Spent != nil {
		out.Spent = s.Spent()
	}
	reply(w, http.StatusOK, out)
}

func (s *Server) setPrefs(w http.ResponseWriter, r *http.Request) {
	b, err := io.ReadAll(io.LimitReader(r.Body, 4096))
	if err != nil || r.Header.Get("Content-Type") != "application/json" {
		problem(w, http.StatusBadRequest, badRequest)
		return
	}
	p, err := s.Chosen.Set(b)
	if errors.Is(err, settings.ErrPrefs) {
		problem(w, http.StatusBadRequest, "没有这个选项")
		return
	}
	// One that could not be written still holds until she is closed.
	reply(w, http.StatusOK, p)
}

// setVoice takes one of the voices on offer.
func (s *Server) setVoice(w http.ResponseWriter, r *http.Request) {
	switch err := s.Models.TakeVoice(r.PathValue("name")); {
	case err == settings.ErrNoVoice:
		problem(w, http.StatusBadRequest, "没有这个声音")
	case err != nil:
		problem(w, http.StatusInternalServerError, notKept)
	default:
		done(w)
	}
}

// setLearns has new movements written for her, or no longer.
func (s *Server) setLearns(w http.ResponseWriter, r *http.Request) {
	if s.Models.Learn(r.PathValue("on") == "on") != nil {
		problem(w, http.StatusInternalServerError, notKept)
		return
	}
	done(w)
}

// setSlots takes services of the player's own, when each of them has answered.
func (s *Server) setSlots(w http.ResponseWriter, r *http.Request) {
	var in map[string]wire.NewSlot
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&in) != nil {
		problem(w, http.StatusBadRequest, badRequest)
		return
	}
	forgets, no := s.Models.Take(r.Context(), in)
	if no != nil {
		reply(w, http.StatusUnprocessableEntity, no)
		return
	}
	reply(w, http.StatusOK, wire.SlotsTaken{Forgets: forgets})
}
