// Movements that come with the program, each of them once.

package book

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"
)

// brought is the file with the names of all pages that ever came with the
// program.
const brought = "brought.txt"

// Bring puts pages that come with the program into the book, each of them once:
// one that the player had her forget does not come back.
func (b *Book) Bring(files [][]byte) error {
	var pages []Page
	for _, text := range files {
		p := Page{Version: Version{By: "her makers", At: time.Now()}}
		if err := json.Unmarshal(text, &p); err != nil {
			return err
		}
		pages = append(pages, p)
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	text, err := os.ReadFile(filepath.Join(b.dir, brought))
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	had := strings.Fields(string(text))
	before := len(had)
	for _, p := range pages {
		name := plain(p.Name)
		if err := p.check(); err != nil {
			return err
		}
		if slices.Contains(had, name) {
			continue
		}
		if _, ok := b.learn[name]; !ok {
			if err := b.keep(p); err != nil {
				return err
			}
		}
		had = append(had, name)
	}
	if len(had) == before {
		return nil
	}
	return b.put(filepath.Join(b.dir, brought), []byte(strings.Join(had, "\n")+"\n"))
}
