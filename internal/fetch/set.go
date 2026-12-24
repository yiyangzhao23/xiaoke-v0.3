// Several files as one download that can be watched, stopped and gone on with.
// One file is fetched in download.go.

package fetch

import (
	"context"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// Progress of a Set. Done counts bytes that are safely on this computer,
// from earlier starts too.
type Progress struct {
	State       string // "", working, done or failed
	Done, Total int64
	Err         error
}

// Set fetches several items one after another as one download.
type Set struct {
	Items []Item
	HTTP  *http.Client
	Stall time.Duration // give up when no byte comes for this long; 0: 30 s

	mu     sync.Mutex
	state  string
	err    error
	done   map[string]int64
	cancel context.CancelFunc
	over   chan struct{}
}

// Progress is how far it is now.
func (s *Set) Progress() Progress {
	s.mu.Lock()
	defer s.mu.Unlock()
	p := Progress{State: s.state, Err: s.err}
	for _, i := range s.Items {
		p.Total += i.Size
		if n, ok := s.done[i.URL]; ok {
			p.Done += n
		} else if i.Have() {
			p.Done += i.Size
		} else if st, err := os.Stat(part(i)); err == nil {
			p.Done += min(st.Size(), i.Size)
		}
	}
	if s.state == "" && p.Done == p.Total && s.have() {
		p.State = "done"
	}
	return p
}

func (s *Set) have() bool {
	for _, i := range s.Items {
		if !i.Have() {
			return false
		}
	}
	return true
}

// Start begins or goes on. It does nothing while already working.
func (s *Set) Start() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.state == "working" {
		return
	}
	ctx, cancel := context.WithCancel(context.Background())
	s.state, s.err, s.cancel, s.over = "working", nil, cancel, make(chan struct{})
	s.done = map[string]int64{}
	over := s.over
	go func() {
		defer close(over)
		defer cancel()
		var err error
		for _, i := range s.Items {
			if err = s.one(ctx, i); err != nil {
				break
			}
		}
		s.mu.Lock()
		s.state, s.err, s.done = "done", nil, nil
		if err != nil {
			s.state, s.err = "failed", err
		}
		if ctx.Err() != nil {
			s.state, s.err = "", nil
		}
		s.mu.Unlock()
	}()
}

// Wait returns when the download has ended, however it ended.
func (s *Set) Wait() {
	s.mu.Lock()
	over := s.over
	s.mu.Unlock()
	if over != nil {
		<-over
	}
}

// Stop ends the download and keeps what is already here.
func (s *Set) Stop() {
	s.mu.Lock()
	cancel, over := s.cancel, s.over
	s.mu.Unlock()
	if cancel != nil {
		cancel()
		<-over
	}
}

func (s *Set) at(i Item, n int64) {
	s.mu.Lock()
	s.done[i.URL] = n
	s.mu.Unlock()
}

// one fetches an item, unless it is here.
func (s *Set) one(ctx context.Context, i Item) error {
	if i.Have() {
		s.at(i, i.Size)
		return nil
	}
	if err := os.MkdirAll(filepath.Dir(i.Path), 0o700); err != nil {
		return disk(err)
	}
	var err error
	// A damaged file starts over once; a cut line is tried three times.
	for damaged, cut := 0, 0; ; {
		err = s.download(ctx, i)
		if errors.Is(err, ErrDamaged) && damaged == 0 {
			damaged++
			continue
		}
		if errors.Is(err, ErrNetwork) && cut < 2 && ctx.Err() == nil {
			cut++
			select {
			case <-time.After(time.Duration(cut) * time.Second):
			case <-ctx.Done():
			}
			continue
		}
		break
	}
	if err != nil {
		return err
	}
	if i.Unpack == nil {
		return disk(os.Rename(part(i), i.Path))
	}
	return unpack(ctx, i)
}
