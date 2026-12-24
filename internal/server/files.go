package server

import (
	"errors"
	"net/http"
	"sync"

	"xiaoke/internal/fetch"
	"xiaoke/internal/wire"
)

// Files are what 小可 fetches at first start, as one download: what she
// hears with, and 《破茧》 if the user picked it.
type Files struct {
	Ear, Avatar fetch.Item
	Ready       func()       // called when the recognizer has just been fetched
	Unable      func() error // why the recognizer cannot run here, or nil

	mu  sync.Mutex
	set *fetch.Set
}

// start begins or goes on, with her figure or without.
func (f *Files) start(avatar bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.set != nil && f.set.Progress().State == string(wire.Working) {
		if !avatar || len(f.set.Items) > 1 {
			return
		}
		f.set.Stop() // go on with both, from where it is
	}
	items := []fetch.Item{f.Ear}
	if avatar {
		// She appears first; typing works from then on.
		items = []fetch.Item{f.Avatar, f.Ear}
	}
	set, had := &fetch.Set{Items: items}, f.Ear.Have()
	f.set = set
	set.Start()
	go func() {
		set.Wait()
		if !had && f.Ear.Have() && f.Ready != nil {
			f.Ready()
		}
	}()
}

func (f *Files) working() bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.set != nil && f.set.Progress().State == string(wire.Working)
}

// Stop ends a download and keeps what is here for next time.
func (f *Files) Stop() {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.set != nil {
		f.set.Stop()
	}
}

// filesState answers how far the files are.
func (s *Server) filesState(w http.ResponseWriter, r *http.Request) {
	f := s.Files
	f.mu.Lock()
	set := f.set
	f.mu.Unlock()
	if set == nil {
		set = &fetch.Set{Items: []fetch.Item{f.Ear}}
	}
	p := set.Progress()
	out := wire.Files{State: wire.Fetching(p.State), Done: p.Done, Total: p.Total, Ear: f.Ear.Have(), Avatar: f.Avatar.Have() || s.ownAvatar()}
	if out.State == wire.Failed {
		out.Problem = trouble(p.Err)
	}
	if out.Ear && f.Unable != nil && f.Unable() != nil {
		out.Ear, out.EarUnable = false, true
	}
	reply(w, http.StatusOK, out)
}

// trouble is why the files did not come. What is not known is the network.
func trouble(err error) wire.Trouble {
	switch {
	case errors.Is(err, fetch.ErrDamaged):
		return wire.Damaged
	case errors.Is(err, fetch.ErrFull):
		return wire.DiskFull
	case errors.Is(err, fetch.ErrDisk):
		return wire.Disk
	}
	return wire.NoNetwork
}

// filesStart fetches them.
func (s *Server) filesStart(w http.ResponseWriter, r *http.Request) {
	s.Files.start(r.URL.Query().Get("avatar") == "1" && !s.ownAvatar())
	s.filesState(w, r)
}
