package talk

import (
	"context"
	"time"
	"unicode/utf8"

	"xiaoke/internal/talk/lines"
	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
)

// maybeDone ends the turn when all of it has been heard.
func (c *Conversation) maybeDone() {
	if t := c.t; c.talking() && t.eof && !t.voice.playing && t.voice.presented == len(t.voice.clauses) && time.Now().After(t.lingers) {
		c.finish(false, "")
	}
}

// fail ends the turn because something in it has failed.
func (c *Conversation) fail(err error) {
	t := c.t
	why := t.fails(err)
	if t.asked && why.kind == wire.Timeout && len(t.voice.clauses) == 0 {
		c.slow(t)
		return
	}
	// Something she wanted to say by herself may fail in silence.
	if t.unasked == "" {
		c.send(wire.Error{Turn: t.n, Why: why.kind, Op: why.op, Model: why.model})
	}
	c.finish(true, "error")
}

// finish ends the current turn once. Heard text alone enters the history.
func (c *Conversation) finish(cut bool, why string) {
	t := c.t
	if t == nil || t.done {
		return
	}
	t.done = true
	if t.hold != 0 && t.th == nil { // no words have come of it
		if why == "error" {
			c.halt() // but there were some, and nobody knows what they said
		}
		c.hold.release(t.hold)
	}
	heard := t.voice.heard
	t.cancel()
	if th := t.th; th != nil {
		th.heard += utf8.RuneCountInString(heard)
		if t.voice.presented < len(t.voice.clauses) || !t.eof {
			th.cut = true
			th.keep()
		}
		if !t.apart && !th.ended {
			th.turn.Stop()
		}
	}
	// That she sees the game is not a remark on it: her next need not wait.
	if heard != "" && t.fixed != lines.Aloud["seeing"] && t.fixed != lines.Aloud["seeingQuiet"] {
		c.remarks.said(t.unasked)
	}
	if heard != "" && t.fixed != "" {
		c.mind.Tell(tool.Event{Text: "你刚才自己说了一句：“" + heard + "”"})
	}
	t.mark("done")
	written := t.written(cut, why)
	written["hear"], written["voice"] = c.speechModels()
	c.notes.Turn(t.thinks(), written)
	if why == "closed" {
		return
	}
	if c.Trace != nil {
		c.Trace(t.traced(cut, why, written)) // complete before the page learns that the turn is done
	}
	c.near()
	c.send(wire.Done{Turn: t.n, History: heard, Cut: cut, Reason: why})
	if t.asked && t.said != "" && !t.apart && !cut && heard != "" {
		c.offerAll(t, heard)
	}
	c.state(wire.Idle)
	if len(c.thoughts) == 0 {
		c.fold()
	}
}

// An answer about a picture that has not begun this long after the
// player's last word is given up.
const slowAfter = 12 * time.Second

func (c *Conversation) patience() time.Duration {
	if c.Patience > 0 {
		return c.Patience
	}
	return slowAfter
}

// slow gives up on an answer that has not begun, says so and offers to ask again.
func (c *Conversation) slow(t *turn) {
	question := t.said
	c.finish(true, "slow")
	c.send(wire.Again{Turn: t.n, Text: question})
	c.tell(lines.Slow)
}

// hintWithin is how long the page waits to hear whether it was a hint.
const hintWithin = 1200 * time.Millisecond

// offerAll offers the whole answer after a hint. Without a judgement it is
// offered too: a button too many is better than none.
func (c *Conversation) offerAll(t *turn, heard string) {
	n, said := t.n, t.said
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), hintWithin)
		defer cancel()
		yes, err := true, error(nil)
		if c.Hinted != nil {
			yes, err = c.Hinted(ctx, said, heard)
		}
		if yes || err != nil {
			c.post(func() { c.send(wire.Hint{Turn: n}) })
		}
	}()
}

// nearly is the part of the hour's limit at which she says so.
const nearly = 0.8

// near warns once that the hour's limit is close.
func (c *Conversation) near() {
	if c.Spent == nil {
		return
	}
	part := c.Spent()
	if part < nearly {
		c.warned = false
	} else if !c.warned && part < 1 {
		c.warned = true
		c.send(wire.Near{})
	}
}
