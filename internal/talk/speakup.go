package talk

import (
	"time"

	"xiaoke/internal/mind"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
)

// reason is why she speaks although the player has said nothing.
type reason string

const (
	fixedLine reason = "line"   // one of her fixed lines, or words that had no turn yet
	notice    reason = "notice" // something that she waited for, or that happened to her
	offer     reason = "offer"  // she offers help
	moment    reason = "moment" // something worth a word has happened in the window
	stuck     reason = "stuck"  // the player seems to be stuck there
)

// own says whether she speaks for a reason of her own, not in answer to
// something and not with a fixed line.
func (r reason) own() bool { return r == moment || r == stuck }

// tell has the page open a turn for one of her fixed lines.
// It goes before whatever fixed line she is still saying.
func (c *Conversation) tell(text string) {
	if c.talking() && c.t.fixed != "" {
		c.finish(true, "line")
	}
	c.waiting.says(text)
	c.send(wire.Urge{Line: true})
}

// speakUp asks the page for a turn, if something waits for one. The page says
// nothing if the moment is bad, so it is asked again.
func (c *Conversation) speakUp() {
	// What she waited for never breaks off a request or a move.
	news := len(c.waiting.news) > 0 && !c.acting()
	if c.talking() || c.waitingWords() == nil && !news || time.Since(c.waiting.asked) < time.Second {
		return
	}
	c.waiting.asked = time.Now()
	c.send(wire.Urge{Line: true})
}

// remark is the page's leave to say what she wanted to say. What comes first
// here goes before the rest.
func (c *Conversation) remark(n int) {
	r := c.remarks.take()
	if !c.newTurn(n, "unasked") {
		return
	}
	t := c.t
	if say := c.waiting.takeLine(); say != "" {
		t.unasked = fixedLine
		c.speakLine(t, say)
		return
	}
	if th := c.waitingWords(); th != nil {
		t.th, t.unasked = th, fixedLine
		c.flow(th)
		return
	}
	if len(c.waiting.news) > 0 && !c.acting() {
		e := c.waiting.take()
		t.unasked = notice
		c.state(wire.Thinking)
		c.think(t, mind.In{Event: &e})
		return
	}
	if r.why == offer && time.Since(r.at) <= urgeLasts {
		t.start, t.unasked = r.at, offer
		t.mark("urge")
		c.speakLine(t, c.remarks.offer())
		return
	}
	if !r.why.own() || !c.window.on || c.window.black || time.Since(r.at) > urgeLasts+judgeWait {
		c.finish(false, "stale")
		return
	}
	c.comments(t, r)
}

// comments has her say something about what she has seen in the window.
func (c *Conversation) comments(t *turn, r remark) {
	t.start, t.unasked = r.at, r.why // times count from the change
	t.mark("urge")
	c.state(wire.Thinking)
	go func() {
		now, err := c.pictures.window(t.ctx, nil)
		c.post(func() {
			if !t.going() {
				return
			}
			if err != nil || !c.remarks.holds(r) {
				c.finish(false, "stale")
				return
			}
			var pictures []tool.Picture
			if r.before != nil {
				pictures = append(pictures, tool.Picture{What: "更早的画面", JPEG: r.before})
			}
			pictures = append(pictures, tool.Picture{What: "此刻的画面", JPEG: now, Fine: true})
			c.think(t, mind.In{Event: &tool.Event{From: "sight", Text: r.words(), Pictures: pictures, Window: true}})
		})
	}()
}

// She does not say again that she is looking so soon after the last time.
const lookAgain = 6 * time.Second

// soon: she is about to use the mouse, and says so.
func (c *Conversation) soon() {
	if c.t != nil {
		c.aside(c.t, []string{lines.ToAct}, 0)
	}
}
