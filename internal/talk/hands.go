package talk

import (
	"context"
	"time"

	"xiaoke/internal/companion"
	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
	"xiaoke/internal/world"
)

// newWorld gives her tools this conversation's window, page and player. What the
// tools do is in internal/world. It calls all this from goroutines of its own.
func (c *Conversation) newWorld() *world.World {
	return &world.World{Hands: c.Hands, Mouse: c.Mouse, Judge: c.Target,
		Picture: func(ctx context.Context, p *world.Part) ([]byte, error) {
			return c.pictures.window(ctx, thousandths(p))
		},
		Face: func(ctx context.Context, p *world.Part) ([]byte, error) {
			return c.pictures.shot(ctx, wire.CameraShot, thousandths(p), false, fetchWait)
		},
		Shared: func() (s world.Shared) {
			w := c.window
			c.within(func() { s = world.Shared{On: w.on, Black: w.black, Label: w.label, Camera: w.camera} })
			return
		},
		Earlier: func(ago time.Duration) (pic []byte, age time.Duration) {
			c.within(func() { pic, age = c.window.eyes.Earlier(time.Now(), ago) })
			return
		},
		Counted: func() (s string) {
			c.within(func() {
				if _, f := c.window.eyes.Now(time.Now()); f != (companion.Facts{}) {
					s = f.Words()
				}
			})
			return
		},
		Chatty: func() (yes bool) {
			c.within(func() { yes = c.remarks.level.Remarks })
			return
		},
		Permit: c.requests.permit, Ask: c.requests.act, AskOpen: c.requests.browse, Waiting: c.waits, Browse: c.Open,
		Show: c.shows, Waits: c.showWaits, Event: c.event, Happened: c.Happened, Trace: c.Trace,
	}
}

func thousandths(p *world.Part) []int {
	if p == nil {
		return nil
	}
	return []int{int(1000 * p.L), int(1000 * p.T), int(1000*p.R + 0.5), int(1000*p.B + 0.5)}
}

// waits: from now on, or no longer, the player's click is waited for.
func (c *Conversation) waits(on bool) {
	c.mind.Waiting(on)
	if on {
		c.post(c.leave)
	}
}

// shows tells the page how far she is with the mouse.
func (c *Conversation) shows(how string, step int, say string) {
	state := wire.Acting(how)
	c.mind.Acting(state != wire.Off)
	c.post(func() {
		c.send(wire.Act{State: state, Step: step, Say: say})
		if state == wire.Soon {
			c.soon()
		}
	})
}

// showWaits tells the page what she waits for. It may be called from the loop.
func (c *Conversation) showWaits(all []world.Wait) {
	out := make([]wire.Wait, len(all))
	for i, w := range all {
		out[i] = wire.Wait{ID: w.ID, For: w.For, Until: w.Until}
	}
	c.post(func() { c.send(wire.Waits{Waits: out}) })
}

// event is something that a tool has noticed. Only what wakes her makes her speak.
func (c *Conversation) event(e tool.Event) {
	c.post(func() {
		if !e.Wake {
			c.mind.Tell(e)
			return
		}
		c.waiting.add(e)
		c.speakUp()
	})
}
