package talk

import (
	"time"

	"xiaoke/internal/companion"
	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
	"xiaoke/internal/world"
)

// window is what she has of the window that the player shares, and of the
// player's camera. Pictures stay in memory and are dropped when she stops
// looking.
type window struct {
	on     bool
	black  bool   // the pictures come, and show nothing
	label  string // the browser's name for it
	eyes   companion.Watcher
	camera bool // the player's camera is on
}

// shows says whether the player shows her that now. Nothing comes from the
// window or the camera once the player has ended that.
func (w *window) shows(of wire.Source) bool {
	return of == her || of == wire.Window && w.on || of == wire.CameraShot && w.camera
}

// shares: the player shares a window from now on, or no longer.
func (c *Conversation) shares(m wire.Watch) {
	c.halt()
	w := c.window
	w.on, w.black, w.label = m.Open, false, m.Label
	w.eyes.Forget()
	c.remarks.reset()
	c.notes.Window(m.Open)
	c.world.Unshared() // perhaps it is another window now
}

// sees takes a small picture of the window.
func (c *Conversation) sees(pic []byte) {
	w := c.window
	if !w.on {
		return
	}
	now := time.Now()
	seen, facts, before := w.eyes.Look(pic, now)
	if seen == companion.CantSee || seen == companion.New || seen == companion.Same {
		if black := seen == companion.CantSee; black != w.black {
			w.black = black
			c.send(wire.Sight{Black: black})
		}
	}
	if seen != companion.CantSee {
		c.world.Saw(pic, seen == companion.New)
	}
	busy := c.talking() || len(c.thoughts) > 0
	if seen == companion.New && before != nil && !busy {
		c.remarks.sees(before, pic, facts, now)
	}
}

// chooses: the player wants her to talk more, or less. Below 话多 no picture goes
// out for anything that she began by herself.
func (c *Conversation) chooses(l companion.Level) {
	c.remarks.reset()
	c.remarks.level = l
	if !l.Remarks {
		c.world.EndOwn()
		c.waiting.drop(world.Own)
	}
}

// firstSight is why she speaks when the player has turned the camera on.
const firstSight = "对方刚打开了摄像头，你现在第一次看见对方。像接通视频那样打个招呼，说一句你看见的。"

// films: the player's camera has been turned on or off. She looks once when
// it is new, and then only when the player says something.
func (c *Conversation) films(m wire.Camera) {
	const from = string(wire.CameraShot)
	c.window.camera = m.Open
	c.notes.Camera(m.Open)
	c.waiting.drop(from)
	if m.Open && m.New {
		c.waiting.add(tool.Event{From: from, Text: firstSight})
		c.speakUp()
	}
}
