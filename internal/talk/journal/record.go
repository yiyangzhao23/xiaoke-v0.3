package journal

import (
	"encoding/json"
	"log"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// Record keeps whole talks in words, on this computer, for somebody who has
// asked for it when starting her. It holds no sound and no pictures. One line
// for each turn, and one for each mark the player sets.
type Record struct {
	Path string
	mu   sync.Mutex
	f    *os.File
	talk int // a page that is opened again begins its turns at 1
}

// New begins a file of its own in a new folder under dir, which only
// this user can read. about goes into its first line.
func New(dir string, about map[string]any) (*Record, error) {
	dir, err := filepath.Abs(dir)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	folder := filepath.Join(dir, now.Format("20060102-150405"))
	if err := os.MkdirAll(folder, 0o700); err != nil {
		return nil, err
	}
	r := &Record{Path: filepath.Join(folder, "talk.jsonl")}
	if r.f, err = os.OpenFile(r.Path, os.O_APPEND|os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600); err != nil {
		return nil, err
	}
	line := map[string]any{"kind": "start"}
	for k, v := range about {
		line[k] = v
	}
	r.put(line)
	return r, nil
}

func (r *Record) put(line map[string]any) {
	r.mu.Lock()
	defer r.mu.Unlock()
	line["at"] = time.Now().Format(time.RFC3339Nano)
	enc := json.NewEncoder(r.f)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(line); err != nil {
		log.Print("record: ", err)
	}
}
