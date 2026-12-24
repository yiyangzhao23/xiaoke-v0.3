package talk

import (
	"time"

	"xiaoke/internal/mind"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/wire"
)

// respond has her answer what the player has said in this turn.
func (c *Conversation) respond(t *turn, text string) {
	t.said = text
	c.send(wire.Transcript{Turn: t.n, Text: text, Whole: t.hearing.whole})
	// Words end what her hands were doing, unless they are about something
	// else. She is held until that is clear.
	c.think(t, mind.In{Words: text})
	decided := t.th.turn.Decided()
	go func() {
		<-decided
		c.post(func() { c.hold.release(t.hold) })
	}()
}

// take lets one line of hers take effect in a turn.
func (c *Conversation) take(t *turn, l mind.Line) {
	t.mark("firstDelta")
	switch {
	case l.Looking:
		c.aside(t, lines.Looking, lookAgain)
	case l.Body != "":
		if l.More {
			c.draws(t, l.Body)
		} else {
			c.moves(t, l.Body)
		}
	case l.Say != "":
		t.voice.writes(l.Say)
		c.says(t, false)
	case l.End:
		c.says(t, true)
	}
}

// says has the next pieces of her answer spoken; with all, everything that is
// written.
func (c *Conversation) says(t *turn, all bool) {
	least := c.Comma
	if least <= 0 {
		least = 6
	}
	clauses := t.voice.cut(least, all)
	if len(clauses) == 0 {
		return
	}
	if t.unasked.own() && len(t.voice.clauses) == 0 && c.remarks.resumed() {
		c.finish(false, "resumed")
		return
	}
	t.voice.says(clauses)
}

// moves hands a line of hers to her body, which reads it itself. It begins
// with the sound of the words after it, and at once if none follow.
func (c *Conversation) moves(t *turn, line string) {
	if !t.moved {
		t.mark("body")
	}
	t.moved = true
	c.learner.does(line)
	c.send(wire.Body{Turn: t.n, Clause: len(t.voice.clauses), Line: line})
}

// draws hands on a drawing as far as it is written. moves follows with all of it.
func (c *Conversation) draws(t *turn, line string) {
	c.send(wire.Body{Turn: t.n, Clause: len(t.voice.clauses), Line: line, More: true})
}

// heardYou is what her body does when she has nothing to say to the player.
const heardYou = `{"head":"nod 0.5"}`

// close: nothing more comes in this turn.
func (c *Conversation) close(t *turn) {
	c.says(t, true)
	if t.done {
		return
	}
	t.eof = true
	if len(t.voice.clauses) == 0 && !t.apart {
		if !t.moved && t.said != "" {
			c.moves(t, heardYou)
		}
		if t.moved {
			c.send(wire.Wordless{Turn: t.n})
			t.lingers = time.Now().Add(1500 * time.Millisecond) // so that it is seen
		}
	}
	c.maybeDone()
}

// speakLine says one of her fixed lines, which needs no model.
func (c *Conversation) speakLine(t *turn, text string) {
	t.fixed = text
	t.voice.pending = text
	c.close(t)
}

// aside has her say one of these few words before her answer.
func (c *Conversation) aside(t *turn, words []string, again time.Duration) {
	if c.asides.say(t.n, words, again) {
		t.mark("look")
	}
}
