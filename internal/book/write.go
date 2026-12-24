// Learning a movement, what the player says about it, and forgetting it.

package book

import (
	"cmp"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"
)

// Write puts a movement into the book, or a new version of one that is there.
// Then the other names stay, and what it is about if nothing new is said.
func (b *Book) Write(p Page) (Page, error) {
	p.Name = strings.TrimSpace(p.Name)
	if p.At.IsZero() {
		p.At = time.Now()
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	if old, ok := b.find(p.Name); ok {
		p.Name = old.Name
		p.About = cmp.Or(p.About, old.About)
		for _, also := range old.Also {
			if !slices.Contains(p.Also, also) {
				p.Also = append(p.Also, also)
			}
		}
		p.Before, p.Said = old.Before, old.Said
		if string(p.Line) != string(old.Line) {
			p.Before = first(append([]Version{old.Version}, old.Before...))
		}
	}
	p.About = line(p.About, longestAbout)
	if err := p.check(); err != nil {
		return Page{}, err
	}
	return p, b.keep(p)
}

// Heard keeps what the player said about a movement she has learnt.
func (b *Book) Heard(name, text string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	p, ok := b.find(name)
	if _, learnt := b.learn[plain(p.Name)]; !ok || !learnt {
		return ErrNone
	}
	p.Said = first(append([]Said{{Text: line(text, 200), At: time.Now()}}, p.Said...))
	return b.keep(p)
}

// Forget takes a movement out of the book, with all its versions, and gives its
// name. What she has from the beginning stays.
func (b *Book) Forget(name string) (string, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	p, _ := b.find(name)
	if _, learnt := b.learn[plain(p.Name)]; p.Name == "" || !learnt {
		return "", ErrNone
	}
	if err := os.Remove(filepath.Join(b.dir, plain(p.Name)+".json")); err != nil && !errors.Is(err, os.ErrNotExist) {
		return "", err
	}
	delete(b.learn, plain(p.Name))
	return p.Name, nil
}
