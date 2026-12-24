package talk

import (
	"xiaoke/internal/wire"
)

// room tells the page when somebody speaks, while the microphone is open. The
// sound is used for nothing else.
type room struct {
	*hub
	// speaking takes the next piece and says whether somebody speaks, or nil.
	speaking func(rate int, pcm []byte) (bool, error)
	sound    chan []byte // or nil: the microphone is not open
}

// listen begins at a sample rate, or ends with 0.
func (r *room) listen(rate int) {
	if r.sound != nil {
		close(r.sound)
		r.sound = nil
	}
	if rate == 0 {
		return
	}
	if r.speaking == nil {
		r.send(wire.Speech{Unable: true})
		return
	}
	r.sound = make(chan []byte, 256)
	go r.follow(rate, r.sound)
}

func (r *room) hears(pcm []byte) {
	if r.sound == nil {
		return
	}
	select {
	case r.sound <- pcm:
	default: // the detector is far behind; it catches up by a gap
	}
}

// follow tells the page of each change, until the sound ends.
func (r *room) follow(rate int, sound chan []byte) {
	was := false
	for pcm := range sound {
		on, err := r.speaking(rate, pcm)
		if err != nil {
			r.post(func() {
				if r.sound == sound {
					r.listen(0)
					r.send(wire.Speech{Unable: true})
				}
			})
			for range sound {
			}
			return
		}
		if on != was {
			was = on
			r.post(func() {
				if r.sound == sound {
					r.send(wire.Speech{On: on})
				}
			})
		}
	}
}
