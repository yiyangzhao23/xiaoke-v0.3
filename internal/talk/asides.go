package talk

import (
	"time"

	"xiaoke/internal/talk/lines"
	"xiaoke/internal/wire"
)

// asides are the few words before an answer that takes long, such as that she is
// looking. They play at once and belong to no history.
type asides struct {
	*hub
	voice lines.Providers // says it only if it keeps the sound, as lines.Kept does
	last  time.Time
	count int
}

// say has her say one of these, if that sound is ready and she has not said such
// a thing within the time given. It says whether she does.
func (a *asides) say(turn int, words []string, again time.Duration) bool {
	kept, ok := a.voice.(interface {
		Sound(text string) (pcm []int16, ok bool)
	})
	if !ok || time.Since(a.last) < again {
		return false
	}
	pcm, ok := kept.Sound(words[a.count%len(words)])
	if !ok {
		return false
	}
	a.last = time.Now()
	a.count++
	a.sound(turn, wire.AsideSound, pcm)
	a.send(wire.Aside{Turn: turn})
	return true
}
