// Package journal is what is written down of a talk, for three readers. Each of
// them has its own rules about what may be in it.
//
//	record.go   a file with every word, only if the player has asked for it
//	notes.go    what one talk adds to that file, a line for each turn
//	trace.go    times, costs and counts, without anybody's words
//	panel.go    small events for the developer's panel, in memory only
//	journal.go  what they share
package journal

import (
	"context"
	"errors"

	"xiaoke/internal/mind"
	"xiaoke/internal/provider"
)

// Why names what went wrong in a word, or that it was only stopped.
func Why(err error) string {
	var e *provider.Error
	switch {
	case errors.As(err, &e):
		return string(e.Kind)
	case errors.Is(err, context.DeadlineExceeded):
		return "late"
	case errors.Is(err, context.Canceled), errors.Is(err, mind.ErrNew), errors.Is(err, mind.ErrStop):
		return "stopped"
	}
	return "failed"
}

// Short keeps a line from the page to a length that her mind and a journal have
// room for.
func Short(s string) string {
	if r := []rune(s); len(r) > 200 {
		return string(r[:200])
	}
	return s
}
