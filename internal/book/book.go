// The book and its files: one for each movement that she has learnt.

package book

import (
	"encoding/json"
	"errors"
	"log"
	"os"
	"path/filepath"
	"sync"
)

// Book holds them all. It may be used from anywhere.
type Book struct {
	dir   string
	mu    sync.Mutex
	given map[string]Page // by plain name
	learn map[string]Page
}

// Open reads the book in a folder. given is what she has from the beginning:
// {"moves":{name: line with "zh" and "also"}}. A file that cannot be read is
// left out and left alone.
func Open(dir string, given []byte) (*Book, error) {
	b := &Book{dir: dir, given: map[string]Page{}, learn: map[string]Page{}}
	var from struct {
		Moves map[string]map[string]json.RawMessage `json:"moves"`
	}
	if err := json.Unmarshal(given, &from); err != nil {
		return nil, err
	}
	for name, line := range from.Moves {
		p := Page{Name: name, Version: Version{By: "given"}}
		_ = json.Unmarshal(line["also"], &p.Also)
		_ = json.Unmarshal(line["zh"], &p.About)
		for _, k := range []string{"zh", "also", "rare"} {
			delete(line, k)
		}
		p.Line, _ = json.Marshal(line)
		b.given[plain(name)] = p
	}
	files, err := os.ReadDir(dir)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}
	for _, f := range files {
		if filepath.Ext(f.Name()) != ".json" {
			continue
		}
		var p Page
		text, err := os.ReadFile(filepath.Join(dir, f.Name()))
		if err == nil {
			err = json.Unmarshal(text, &p)
		}
		if err == nil {
			err = p.check()
		}
		if err != nil {
			log.Printf("her book: %s: %v", f.Name(), err)
			continue
		}
		b.learn[plain(p.Name)] = p
	}
	return b, nil
}

func (b *Book) keep(p Page) error {
	text, err := json.MarshalIndent(p, "", "  ")
	if err != nil {
		return err
	}
	if err := b.put(filepath.Join(b.dir, plain(p.Name)+".json"), text); err != nil {
		return err
	}
	b.learn[plain(p.Name)] = p
	return nil
}

// put writes a file whole or not at all.
func (b *Book) put(file string, text []byte) error {
	if err := os.MkdirAll(b.dir, 0o700); err != nil {
		return err
	}
	if err := os.WriteFile(file+".part", text, 0o600); err != nil {
		return err
	}
	return os.Rename(file+".part", file)
}
