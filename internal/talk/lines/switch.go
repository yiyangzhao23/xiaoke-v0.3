package lines

import (
	"context"
	"sync/atomic"

	"xiaoke/internal/provider"
)

// Switch is the Providers in use. Another voice takes its place between two
// requests; what is under way ends with the old one.
type Switch struct{ now atomic.Pointer[Kept] }

// Use takes this one from now on.
func (s *Switch) Use(l *Kept) { s.now.Store(l) }

// Client is the one in use.
func (s *Switch) Client() *provider.Client { return s.now.Load().Providers.(*provider.Client) }

// Transcribe gives the words in a recording.
func (s *Switch) Transcribe(ctx context.Context, wav []byte) (string, error) {
	return s.now.Load().Transcribe(ctx, wav)
}

// Speak says a text.
func (s *Switch) Speak(ctx context.Context, text string, pcm func([]int16)) error {
	return s.now.Load().Speak(ctx, text, pcm)
}

// Sound is that of a fixed line, if it has been made.
func (s *Switch) Sound(text string) ([]int16, bool) { return s.now.Load().Sound(text) }

// Prepare makes the fixed lines that are still missing.
func (s *Switch) Prepare(ctx context.Context) error { return s.now.Load().Prepare(ctx) }
