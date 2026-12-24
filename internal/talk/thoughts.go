package talk

import (
	"context"
	"errors"

	"xiaoke/internal/mind"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/world"
)

// thought is one turn of her mind. It is not the same as a turn of the page:
// while a request waits for the player's click, or she uses the mouse, the
// player may talk on, and what she says afterwards needs a turn of its own.
type thought struct {
	turn  *mind.Turn
	lines []mind.Line // not said yet
	heard int         // characters the player has heard
	cut   bool        // and not the rest
	ended bool
	err   error
}

// speaks says whether there are words among the lines.
func (th *thought) speaks() bool {
	for _, l := range th.lines {
		if l.Say != "" {
			return true
		}
	}
	return false
}

// keep tells her mind how much of it was heard.
func (th *thought) keep() {
	if th.cut {
		th.turn.Keep(th.heard)
	}
}

// passed: the moment for what she has not said yet is over.
func (th *thought) passed() { th.lines, th.cut = nil, true }

// stopped says whether it ended because something newer came, or on demand.
func (th *thought) stopped() bool {
	return errors.Is(th.err, mind.ErrNew) || errors.Is(th.err, mind.ErrStop)
}

// think has her mind take up what the player said, or what happened, and
// speak in turn t.
func (c *Conversation) think(t *turn, in mind.In) {
	c.around(&in)
	for _, th := range c.thoughts {
		if len(th.lines) > 0 {
			th.passed()
		}
		th.keep()
	}
	if in.Event == nil {
		for _, e := range c.waiting.takeAll() { // the player was quicker
			c.mind.Tell(e)
		}
	}
	ctx := world.WithTurn(c.ctx, world.Turn{Said: in.Words, Asked: in.Event == nil, Woken: in.Event != nil && in.Event.Window})
	t.mark("llmRequest")
	th := &thought{turn: c.mind.Begin(ctx, in)}
	c.thoughts = append(c.thoughts, th)
	t.th = th
	go func() {
		end := th.turn.End()
		c.post(func() {
			th.ended, th.err = true, end.Err
			c.flow(th)
		})
	}()
}

// around adds what is true of her and of the window at this moment.
func (c *Conversation) around(in *mind.In) {
	w := c.window
	in.Shared = w.on && !w.black
	in.Camera = w.camera
	if w.on && w.black {
		in.Now += "对方给你看了窗口，可传过来的画面是黑的，你什么都看不见；要请对方把游戏换成窗口模式。"
	}
	if in.Shared && c.Hands == nil {
		in.Now += "这台电脑上你动不了鼠标，只能看。"
	}
	in.Body = c.pose
	in.Did = c.learner.about()
	in.Now += c.learner.now()
}

// written adds a line that her mind has written.
func (c *Conversation) written(from *mind.Turn, l mind.Line) {
	for _, th := range c.thoughts {
		if th.turn == from && !th.cut {
			th.lines = append(th.lines, l)
			c.flow(th)
		}
	}
}

// flow lets what she has thought take effect, in the turn it belongs to or
// in one that the page opens for it.
func (c *Conversation) flow(th *thought) {
	t := c.t
	if !c.talking() || t.th != th || t.apart {
		c.flowApart(th)
		return
	}
	news := th.lines
	th.lines = nil
	for _, l := range news {
		c.take(t, l)
		if t.done {
			return
		}
	}
	if !th.ended {
		return
	}
	c.forget(th)
	if th.err != nil && !th.stopped() {
		c.fail(th.err)
		return
	}
	c.close(t)
}

// flowApart is for a thought without a turn of its own: what it says waits for one.
func (c *Conversation) flowApart(th *thought) {
	switch {
	case th.ended && th.stopped():
		th.passed()
		th.keep()
	case th.ended && th.err != nil && !errors.Is(th.err, context.Canceled):
		c.tell(lines.Trouble)
	}
	if th.ended && !th.speaks() {
		c.forget(th)
		return
	}
	c.speakUp()
}

func (c *Conversation) forget(th *thought) {
	for i, x := range c.thoughts {
		if x == th {
			c.thoughts = append(c.thoughts[:i:i], c.thoughts[i+1:]...)
			return
		}
	}
}

// waitingWords is the first thought with words that have no turn yet.
func (c *Conversation) waitingWords() *thought {
	for _, th := range c.thoughts {
		if th.speaks() {
			return th
		}
	}
	return nil
}

// leave ends the page's turn as soon as what she said has been heard. Her
// mind goes on without it.
func (c *Conversation) leave() {
	if t := c.t; c.talking() && t.th != nil && !t.apart {
		c.flow(t.th)
		if !t.done && t.th != nil {
			t.apart = true
			c.close(t)
		}
	}
}

// alone: this thought goes on without a turn of the page, because it waits for
// the player's click or uses the mouse.
func (c *Conversation) alone(th *thought) bool {
	return !th.ended && (!c.talking() || c.t.th != th || c.t.apart)
}

// acting says whether there is such a thought.
func (c *Conversation) acting() bool {
	for _, th := range c.thoughts {
		if c.alone(th) {
			return true
		}
	}
	return false
}

// halt ends whatever she does with the mouse, at once, and says whether
// there was anything.
func (c *Conversation) halt() bool {
	was := false
	for _, th := range c.thoughts {
		if c.alone(th) {
			was = true
			th.passed()
			th.turn.Stop()
			th.keep()
		}
	}
	return was
}
