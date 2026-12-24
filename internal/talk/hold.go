package talk

import (
	"xiaoke/internal/wire"
)

// hold keeps her from the next move with the mouse while the player speaks,
// until it is clear what the player wants.
type hold struct {
	*hub
	world interface{ Hold(on bool) }
	last  int  // the newest hold
	told  bool // the page knows of it
}

// on keeps her from the next move, and says which hold that is. Only the
// newest can be released. acting says whether she is at something: then the
// page is told.
func (h *hold) on(acting bool) int {
	h.last++
	h.world.Hold(true)
	if acting && !h.told {
		h.told = true
		h.send(wire.Held{On: true})
	}
	return h.last
}

func (h *hold) release(n int) {
	if n != h.last {
		return
	}
	h.world.Hold(false)
	if h.told {
		h.told = false
		h.send(wire.Held{On: false})
	}
}
