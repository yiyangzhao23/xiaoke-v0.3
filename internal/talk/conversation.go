package talk

import (
	"context"
	"log"
	"time"

	"xiaoke/internal/mind"
	"xiaoke/internal/talk/journal"
	"xiaoke/internal/wire"
	"xiaoke/internal/world"
)

const tickEvery = 50 * time.Millisecond

// Conversation owns every turn of one page connection. All state changes
// happen on Run's goroutine; the others only post events.
type Conversation struct {
	Parts
	Out Link
	// Spent is how much of the hour's limit is used, from 0 to 1, or nil.
	Spent func() float64

	*hub
	ctx   context.Context
	mind  *mind.Mind
	world *world.World
	notes *journal.Notes

	window   *window
	remarks  *remarks
	waiting  *waiting
	pictures *pictures
	room     *room
	asides   *asides
	requests *requests
	hold     *hold
	learner  *learner
	panel    *panel

	t         *turn // the newest one, which may be over
	last      int   // its number
	thoughts  []*thought
	pose      string   // what her body is doing, in its own words
	reflected bool     // the look that ends next was one in the mirror
	folding   bool     // her mind shortens what was said
	refused   []string // models that the page knows the account may not use
	warned    bool     // the page knows that the hour's limit is near
}

// assemble makes the parts, and wakes her.
func (c *Conversation) assemble(ctx context.Context) error {
	c.ctx = ctx
	c.window = &window{}
	c.waiting = &waiting{}
	c.pictures = &pictures{hub: c.hub, open: c.window.shows}
	c.room = &room{hub: c.hub, speaking: c.Speaking}
	c.asides = &asides{hub: c.hub, voice: c.Providers}
	c.panel = &panel{hub: c.hub, from: c.Watch}
	c.remarks = &remarks{hub: c.hub, window: c.window, ask: c.Judge, trace: c.Trace, talking: c.talking, level: levelAtFirst}
	c.requests = &requests{hub: c.hub, system: c.Permit, waits: c.waits}
	c.world = c.newWorld()
	c.hold = &hold{hub: c.hub, world: c.world}
	c.learner = &learner{hub: c.hub, ctx: ctx, book: c.Book, composer: c.Compose, mayTell: c.MayTell,
		practise: c.pictures.practise, news: c.waiting.add, wrote: c.wrote}
	return c.wake()
}

// Run processes page messages until in closes or ctx ends.
func (c *Conversation) Run(ctx context.Context, in <-chan Inbound) {
	c.hub = newHub(c.Out)
	defer close(c.stopped)
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	c.notes = c.Record.Begin()
	if err := c.assemble(ctx); err != nil {
		log.Print("her mind: ", err)
		return
	}
	defer c.room.listen(0)
	tick := time.NewTicker(tickEvery)
	defer tick.Stop()
	defer func() {
		c.halt()
		c.finish(true, "closed")
		c.world.EndWait(0)
		c.notes.Close()
	}()
	if c.Record != nil {
		c.send(wire.Recording{Where: c.Record.Path})
	}
	c.learner.learnt()
	c.state(wire.Idle)
	for {
		select {
		case <-ctx.Done():
			return
		case m, ok := <-in:
			if !ok {
				return
			}
			c.handle(m)
		case f := <-c.events:
			f()
		case <-tick.C:
			c.tick()
		}
	}
}

// tick looks at what has become due only because time has passed.
func (c *Conversation) tick() {
	if c.talking() && c.t.late() {
		c.finish(true, "late")
	}
	if c.talking() && c.t.waits() > c.patience() {
		c.slow(c.t)
	}
	if c.talking() && c.t.voice.pending != "" {
		c.says(c.t, false)
	}
	c.maybeDone()
	c.speakUp()
	c.panel.show(false)
}

// talking says whether a turn goes on.
func (c *Conversation) talking() bool { return c.t != nil && !c.t.done }

func (c *Conversation) state(s wire.Doing) { c.send(wire.State{State: s}) }
