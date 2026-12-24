package lines

import (
	"context"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"os"
	"path/filepath"
	"sync"

	"xiaoke/internal/provider"
)

// Providers are her ears and her voice. provider.Client is the one that is
// wired in.
type Providers interface {
	Transcribe(ctx context.Context, wav []byte) (string, error)
	Speak(ctx context.Context, text string, pcm func([]int16)) error
}

// Kept keeps the sound of her fixed lines on this computer, made once per
// voice, so that they start at once and need no network.
type Kept struct {
	Providers
	Dir   string
	Voice string // another voice needs its own
	Texts []string
	once  sync.Mutex
}

func (l *Kept) file(text string) string {
	for _, t := range l.Texts {
		if t == text {
			sum := sha256.Sum256([]byte(l.Voice + "\n" + text))
			return filepath.Join(l.Dir, hex.EncodeToString(sum[:12]))
		}
	}
	return ""
}

// Prepare makes the lines that are still missing.
func (l *Kept) Prepare(ctx context.Context) error {
	l.once.Lock()
	defer l.once.Unlock()
	for _, t := range l.Texts {
		if _, ok := l.Sound(t); ok {
			continue
		}
		if err := l.Speak(ctx, t, func([]int16) {}); err != nil {
			return err
		}
	}
	return nil
}

// Sound is that of a fixed line, if it has been made.
func (l *Kept) Sound(text string) (pcm []int16, ok bool) {
	b, err := os.ReadFile(l.file(text))
	// It begins with its rate. One of another rate is made again.
	if err != nil || len(b) <= 4 || len(b)%2 != 0 || binary.LittleEndian.Uint32(b) != provider.Rate {
		return nil, false
	}
	pcm = make([]int16, (len(b)-4)/2)
	for i := range pcm {
		pcm[i] = int16(binary.LittleEndian.Uint16(b[4+2*i:]))
	}
	return pcm, true
}

// Speak says a text: a fixed line from here, everything else with the voice.
func (l *Kept) Speak(ctx context.Context, text string, pcm func([]int16)) error {
	file := l.file(text)
	if file == "" {
		return l.Providers.Speak(ctx, text, pcm)
	}
	if samples, ok := l.Sound(text); ok {
		pcm(samples)
		return nil
	}
	kept := binary.LittleEndian.AppendUint32(nil, provider.Rate)
	err := l.Providers.Speak(ctx, text, func(s []int16) {
		for _, v := range s {
			kept = binary.LittleEndian.AppendUint16(kept, uint16(v))
		}
		pcm(s)
	})
	if err != nil || len(kept) <= 4 {
		return err
	}
	// A line that cannot be kept is made again next time.
	if os.MkdirAll(l.Dir, 0o700) == nil {
		part := file + ".part"
		if os.WriteFile(part, kept, 0o600) == nil {
			_ = os.Rename(part, file)
		}
	}
	return nil
}
