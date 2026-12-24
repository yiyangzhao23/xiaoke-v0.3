// One movement as it stands in the book, and what may stand there.

package book

import (
	"encoding/json"
	"errors"
	"strings"
	"time"
	"unicode"
)

// Version is how a movement goes, as it was written at one time.
type Version struct {
	// Line is what her body takes: a line in her body language.
	Line json.RawMessage `json:"line"`
	// Program made the line, if it was not written directly.
	Program string    `json:"program,omitempty"`
	By      string    `json:"by"` // the model or the person who wrote it
	At      time.Time `json:"at"`
}

// Page is one movement.
type Page struct {
	Name  string   `json:"name"`
	Also  []string `json:"also,omitempty"`  // other names
	About string   `json:"about,omitempty"` // one line, for the mind that picks it
	Version
	Before []Version `json:"before,omitempty"` // the newest first
	Said   []Said    `json:"said,omitempty"`   // the newest first
}

// Said is what the player said about it.
type Said struct {
	Text string    `json:"text"`
	At   time.Time `json:"at"`
}

// How much of it is kept. The names stand in every request.
const (
	longestName  = 20 // characters
	longestAbout = 60
	longestLine  = 100_000 // bytes
	mostKept     = 10      // versions, and things said
	mostListed   = 60      // names
)

// Why a movement was not taken, or not found.
var (
	ErrName = errors.New("it needs a short name")
	ErrLine = errors.New("it is no line for her body, or too long")
	ErrNone = errors.New("she has not learnt that")
)

func (p Page) check() error {
	if n := len([]rune(p.Name)); plain(p.Name) == "" || n > longestName {
		return ErrName
	}
	var line map[string]json.RawMessage
	if len(p.Line) > longestLine || json.Unmarshal(p.Line, &line) != nil || len(line) == 0 {
		return ErrLine
	}
	return nil
}

// plain is a name as it is looked up, and as its file is called: letters and
// digits only.
func plain(name string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			return unicode.ToLower(r)
		}
		return -1
	}, name)
}

func first[T any](all []T) []T { return all[:min(len(all), mostKept)] }

// line is text on one line, and not longer than that many characters.
func line(text string, most int) string {
	r := []rune(strings.Join(strings.FieldsFunc(text, func(r rune) bool { return unicode.IsSpace(r) || unicode.IsControl(r) }), " "))
	return string(r[:min(len(r), most)])
}
