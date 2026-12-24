package talk

import (
	"sync"

	"xiaoke/internal/wire"
)

// hub is what every part of a conversation uses: the loop, in which all state
// changes happen one after another, and the way to the page.
type hub struct {
	events  chan func()
	stopped chan struct{} // closed when the loop has ended
	mu      sync.Mutex    // guards page
	page    Link
}

func newHub(page Link) *hub {
	return &hub{events: make(chan func(), 256), stopped: make(chan struct{}), page: page}
}

// post has f done in the loop, later. Any goroutine may call it.
func (h *hub) post(f func()) {
	select {
	case h.events <- f:
	case <-h.stopped:
	}
}

// within has f done in the loop and waits for it. The loop itself must not
// call it.
func (h *hub) within(f func()) {
	done := make(chan struct{})
	h.post(func() { defer close(done); f() })
	select {
	case <-done:
	case <-h.stopped:
	}
}

// send tells the page something. Any goroutine may call it.
func (h *hub) send(m wire.Message) {
	h.mu.Lock()
	defer h.mu.Unlock()
	_ = h.page.Say(m)
}

// sound sends the page a piece of her voice. Any goroutine may call it.
func (h *hub) sound(turn, clause int, pcm []int16) {
	b := wire.Sound(turn, clause, pcm)
	h.mu.Lock()
	defer h.mu.Unlock()
	_ = h.page.Binary(b)
}
