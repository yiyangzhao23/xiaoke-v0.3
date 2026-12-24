// Keeping her hands still while the player may be talking.

package world

import (
	"context"
)

// Hold keeps her from the next move while the player may be talking.
func (w *World) Hold(on bool) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if on == w.held {
		return
	}
	if w.held = on; on {
		w.freed = make(chan struct{})
		if w.began != nil {
			close(w.began)
			w.began = nil
		}
	} else {
		close(w.freed)
	}
}

// free waits until she is not held, and says whether she was.
func (w *World) free(ctx context.Context) (waited bool, err error) {
	for {
		w.mu.Lock()
		held, freed := w.held, w.freed
		w.mu.Unlock()
		if !held {
			return waited, ctx.Err()
		}
		waited = true
		select {
		case <-freed:
		case <-ctx.Done():
			return waited, ctx.Err()
		}
	}
}

// untilHeld ends with ctx, or as soon as the player begins to speak: a key
// that is held down is let go then.
func (w *World) untilHeld(ctx context.Context) (context.Context, context.CancelFunc) {
	ctx, cancel := context.WithCancel(ctx)
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.held {
		cancel()
		return ctx, cancel
	}
	if w.began == nil {
		w.began = make(chan struct{})
	}
	began := w.began
	go func() {
		select {
		case <-began:
			cancel()
		case <-ctx.Done():
		}
	}()
	return ctx, cancel
}
