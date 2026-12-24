// The movement that is being worked out. The writing is in internal/compose.

package book

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"time"
)

// Draft is a movement that is being worked out. It stands in the book until it
// is one, so that whoever opens her next goes on where it was left.
type Draft struct {
	Words []string  `json:"words"`          // what the player said that it is about, the oldest first
	Talk  string    `json:"talk,omitempty"` // what was said before that
	Of    string    `json:"of,omitempty"`   // the movement that is to be better
	At    time.Time `json:"at"`
	// Begun counts the requests to the model, also one that was cut off, and
	// Spent the dollars.
	Begun  int     `json:"begun"`
	Spent  float64 `json:"spent"`
	Rounds []Round `json:"rounds,omitempty"`
	Best   *Page   `json:"best,omitempty"` // the last that could be practised
}

// Round is what was written once, and what came of it when she practised it:
// "" if that has not been seen yet.
type Round struct {
	By    string `json:"by"`
	Wrote string `json:"wrote"`
	Came  string `json:"came,omitempty"`
}

// There is one at a time. Its name is no movement's.
func (b *Book) draft() string { return filepath.Join(b.dir, "draft") }

// Draft is the one that is there, or nil.
func (b *Book) Draft() *Draft {
	b.mu.Lock()
	defer b.mu.Unlock()
	text, err := os.ReadFile(b.draft())
	var d Draft
	if err != nil || json.Unmarshal(text, &d) != nil || len(d.Words) == 0 {
		return nil
	}
	return &d
}

// Work keeps one, or removes it if it is nil.
func (b *Book) Work(d *Draft) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if d == nil {
		if err := os.Remove(b.draft()); !errors.Is(err, os.ErrNotExist) {
			return err
		}
		return nil
	}
	text, err := json.MarshalIndent(d, "", "  ")
	if err != nil {
		return err
	}
	return b.put(b.draft(), text)
}
