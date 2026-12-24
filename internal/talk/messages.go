package talk

import (
	"xiaoke/internal/companion"
	"xiaoke/internal/talk/journal"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
)

const maxTextRune = 500

func (c *Conversation) handle(in Inbound) {
	if in.Raw != nil {
		c.raw(in.Raw)
	} else if !c.atAnyTime(in.Msg) {
		c.inTurn(in.Msg)
	}
}

// raw takes a picture or a piece of sound: for the turn that listens, or
// for 0 only to tell when somebody speaks.
func (c *Conversation) raw(b []byte) {
	n, data, ok := wire.Number(b)
	if !ok {
		return
	}
	t := c.t
	switch {
	case len(data) > 0 && n == wire.AskedPicture:
		c.pictures.arrived(data)
	case len(data) > 0 && n == wire.SmallPicture:
		c.sees(data)
	case n == 0:
		c.room.hears(data)
	case t != nil && t.hearing.listening && int(n) == t.n:
		t.hearing.sound(data)
	}
}

// atAnyTime takes what does not depend on a turn, and says whether it was that.
func (c *Conversation) atAnyTime(m wire.Message) bool {
	switch m := m.(type) {
	case wire.Listen:
		c.room.listen(m.Rate)
	case wire.Watch:
		c.shares(m)
	case wire.Camera:
		c.films(m)
	case wire.Microphone:
		c.notes.Microphone(m.Name, m.Why)
		c.Trace.Put(map[string]any{"mic": journal.Short(m.Why)}) // without the name: it may be a person's
	case wire.Looked, wire.Mirrored, wire.Practised:
		c.pictures.answered(m)
	case wire.Pose:
		c.poses(m)
	case wire.Figure:
		c.mind.Figure(m.Text)
		c.learner.goesOn() // she has a body to practise with
	case wire.Room:
		c.mind.Room(m.Text)
	case wire.Began:
		if t := c.t; t != nil && t.n == m.Turn {
			c.notes.Began(m, t.thinks(), t.since())
		}
	case wire.Key: // another one, which may be allowed what the last was not
		c.refused = nil
		c.mind.Unbar()
	case wire.Forget: // from the settings
		if err := c.learner.forgets(m.Name); err == nil {
			c.mind.Tell(tool.Event{From: "book", Text: "对方让你忘掉了一个动作：" + journal.Short(m.Name) + "。你不会它了。"})
		}
	case wire.Level:
		if l, ok := companion.Levels[string(m.Level)]; ok && l != c.remarks.level {
			c.chooses(l)
		}
	case wire.Say:
		// Only what she always says, by its name.
		if line := lines.Aloud[m.Name]; line != "" {
			c.tell(line)
		}
	case wire.WaitOff:
		c.world.EndWait(m.ID)
	case wire.ActPermit:
		c.requests.agreed()
	case wire.ActYes:
		c.requests.yes(m.ID)
	case wire.ActNo:
		c.requests.no()
	case wire.ActStop:
		if c.halt() {
			c.tell(lines.Aloud["mouse"])
		}
	case wire.Remark:
		c.remark(m.Turn)
	case wire.Debug:
		c.panel.opens(m)
	case wire.Mark:
		c.notes.Mark(m.Turn, journal.Short(m.Text))
	default:
		return false
	}
	return true
}

// inTurn takes the beginning of a turn, and what belongs to the current one.
func (c *Conversation) inTurn(m wire.Message) {
	switch m := m.(type) {
	case wire.Talk:
		c.begins(m)
	case wire.Text:
		c.types(m)
	case wire.Endpoint:
		if t := c.current(m.Turn); t != nil {
			c.endpoint(t)
		}
	case wire.Cursor:
		if t := c.current(m.Turn); t != nil {
			t.voice.played(m.Clause, m.Samples)
		}
	case wire.Silent:
		if t := c.current(m.Turn); t != nil {
			t.voice.silence()
		}
	case wire.Audible:
		if t := c.current(m.Turn); t != nil {
			t.mark("firstAudible")
		}
	case wire.Stop:
		if t := c.current(m.Turn); t != nil {
			c.finish(true, "stop")
		}
	}
}

// current is the turn of this number, if it goes on, or nil.
func (c *Conversation) current(n int) *turn {
	if c.talking() && c.t.n == n {
		return c.t
	}
	return nil
}

// poses takes the news of her body.
func (c *Conversation) poses(m wire.Pose) {
	c.notes.Felt(c.last, c.t.thinks(), m)
	if m.Now != "" {
		c.pose = journal.Short(m.Now)
	}
	if m.Cannot != "" {
		c.mind.Tell(tool.Event{From: "body", Text: journal.Short(m.Cannot)})
	}
	if m.Noticed != "" {
		c.waiting.add(tool.Event{From: "body", Text: journal.Short(m.Noticed)})
		c.speakUp()
	}
}
