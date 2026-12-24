package talk

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"slices"
	"time"

	"xiaoke/body"
	"xiaoke/internal/compose"
	"xiaoke/internal/mind"
	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
)

// wake makes her mind, with the tools that she has here.
func (c *Conversation) wake() error {
	tools := c.world.Tools()
	if c.Mirror {
		tools = withMirror(tools, c.reflect)
	}
	if c.Hands == nil {
		tools = slices.DeleteFunc(slices.Clone(tools), func(t tool.Tool) bool { return t.Name == "computer" })
	}
	if c.Book != nil {
		tools = append(tools, c.learner.canForget())
	}
	m, err := mind.New(mind.Parts{Quick: c.Minds.Quick, See: c.Minds.See, Playing: c.Minds.Playing, Attention: c.Minds.Attention,
		Glance: c.world.First, Still: c.still, Session: session(), Body: body.Page, More: body.More, Tools: tools,
		Learn: c.learner.learn, Knows: c.learner.knows,
		Out:  func(from *mind.Turn, l mind.Line) { c.post(func() { c.written(from, l) }) },
		Note: c.noted})
	c.mind, c.learner.mind = m, m
	return err
}

// still is the player as the camera shows them now, small, or nil. A page
// that is slow to draw may be late with it: an answer does not wait for that,
// but her first look does, or she would greet somebody she has not seen.
func (c *Conversation) still(ctx context.Context, first bool) []byte {
	wait := fetchWait
	if first {
		wait = firstWait
	}
	pic, err := c.pictures.shot(ctx, wire.CameraShot, nil, true, wait)
	if err != nil {
		return nil
	}
	return pic
}

// fold shortens a long conversation while nobody talks.
func (c *Conversation) fold() {
	if c.folding || c.mind == nil {
		return
	}
	c.folding = true
	go func() {
		ctx, cancel := context.WithTimeout(c.ctx, 20*time.Second)
		defer cancel()
		_ = c.mind.Fold(ctx) // if it fails, the next pause will do
		c.post(func() { c.folding = false })
	}()
}

// noted takes each step of her thinking as it happens. Any goroutine may call it.
func (c *Conversation) noted(s mind.Step) {
	c.notes.Step(s)
	c.Trace.Step(s)
	c.Watch.Step(s)
	// She goes on without attention, or with another of her minds, only worse:
	// the player has to know why.
	if e := (*provider.Error)(nil); (s.Kind == "attention" || s.Kind == "answered") && errors.As(s.Err, &e) && e.Kind == provider.KindModel {
		c.post(func() {
			if !slices.Contains(c.refused, e.Model) { // once is enough
				c.refused = append(c.refused, e.Model)
				c.send(wire.Refused{Model: e.Model})
			}
		})
	}
	if s.Kind == "result" {
		c.post(func() { c.looked(s.Who) })
	}
}

// looked: one of her tools has given its result. If she has seen the window, a
// hint may be offered after her answer.
func (c *Conversation) looked(tool string) {
	if tool == "look" && c.reflected {
		c.reflected = false
		return
	}
	if t := c.t; c.talking() && !t.apart && (tool == "glance" || tool == "look") {
		t.asked = true
	}
}

// session is a random name for one conversation, so that the service keeps
// what stays the same of it. It says nothing about the player.
func session() string {
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// wrote keeps a round for a person to follow.
func (c *Conversation) wrote(s compose.Step) {
	x := map[string]any{"round": s.Round, "model": s.Model, "text": s.Wrote, "tried": s.Tried.Text, "failed": s.Tried.Failed,
		"content": s.Content, "cost": s.Cost, "took": s.Took.Milliseconds()}
	if s.Err != nil {
		x["err"] = s.Err.Error()
	}
	c.notes.Round(x)
	if c.Trace != nil { // without what was written
		c.Trace(map[string]any{"compose": map[string]any{"round": s.Round, "model": s.Model, "cost": s.Cost, "took": s.Took.Milliseconds(), "content": s.Content}})
	}
}
