package talk

import (
	"context"
	"strings"

	"xiaoke/internal/sound"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/talk/segment"
)

const (
	maxUtterSec = 30
	minUtterMs  = 250
)

// hearer is what a hearing needs of its turn.
type hearer interface {
	mark(stage string)
	going() bool        // the turn is not over
	early(words string) // heard so far, while the player still speaks
	heard(words string) // all of it; "" is nothing
	fail(err error)
}

// hearing is what a turn has of the player's voice. Each piece that ends with a
// pause is written down at once, by one request at a time.
type hearing struct {
	*hub
	by  lines.Providers
	ctx context.Context
	to  hearer

	audio     []byte
	rate      int
	listening bool
	whole     bool // begins with the turn before, cut off by a pause
	pauses    *segment.Segmenter
	from      int     // byte offset where the open segment starts
	queue     []piece // closed voiced segments waiting to be written down
	parts     []segment.Part
	asking    bool // a request is under way
	ended     bool // the player has finished

	requests  int
	tailMs    int  // audio still not written down when the player finished
	busyAtEnd bool // and a request was under way then
}

type piece struct {
	from, to int
	forced   bool // closed without a pause
}

// begins listens at this rate; before is what was said before a pause, or nil.
func (h *hearing) begins(rate int, before []byte) {
	h.audio, h.whole = before, len(before) > 0
	h.rate, h.listening = rate, true
	h.pauses = segment.New(rate)
}

// sound is a piece of what the player says.
func (h *hearing) sound(pcm []byte) {
	if len(h.audio)+len(pcm) > 2*h.rate*maxUtterSec {
		return
	}
	h.audio = append(h.audio, pcm...)
	for _, cut := range h.pauses.Scan(h.audio) {
		h.closes(cut.At, cut.Forced)
	}
	h.pump()
}

func (h *hearing) tooShort() bool { return len(h.audio) < 2*h.rate*minUtterMs/1000 }

// ends: the player has finished. What is left is written down, and then the
// turn hears all of it.
func (h *hearing) ends() {
	h.tailMs = (len(h.audio) - h.from) * 1000 / (2 * h.rate)
	h.busyAtEnd = h.asking || len(h.queue) > 0
	h.closes(len(h.audio), false)
	h.ended = true
	h.pump()
}

// closes ends the open segment at a byte offset. One without speech is dropped.
func (h *hearing) closes(end int, forced bool) {
	from := h.from
	h.from = end
	if end > from && h.pauses.Voiced(h.audio[from:end]) {
		h.queue = append(h.queue, piece{from, end, forced})
	}
}

// pump sends the waiting segments as one request when none is under way.
// After the end, the words are final once nothing is left.
func (h *hearing) pump() {
	if h.asking || !h.to.going() {
		return
	}
	if len(h.queue) == 0 {
		if h.ended {
			h.to.mark("asrFinal")
			h.to.heard(segment.Join(h.parts))
		}
		return
	}
	first, last := h.queue[0], h.queue[len(h.queue)-1]
	h.queue = nil
	wav := sound.WAV(h.audio[first.from:last.to], h.rate)
	h.asking = true
	h.requests++
	if h.ended {
		h.to.mark("asrRequest")
	}
	go func() {
		text, err := h.by.Transcribe(h.ctx, wav)
		h.post(func() { h.written(text, last.forced, err) })
	}()
}

func (h *hearing) written(text string, forced bool, err error) {
	if !h.to.going() {
		return
	}
	h.asking = false
	if err != nil {
		h.to.mark("asrFinal")
		h.to.fail(err)
		return
	}
	if text = strings.TrimSpace(text); text != "" {
		h.parts = append(h.parts, segment.Part{Text: text, Forced: forced})
		if !h.ended {
			h.to.early(segment.Join(h.parts))
		}
	}
	h.pump()
}
