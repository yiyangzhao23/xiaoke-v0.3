package talk

import (
	"context"
	"errors"
	"log"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

// turn is one turn of the page: what the player says, or why she speaks by
// herself, and what she says and does then.
type turn struct {
	c       *Conversation
	hearing hearing
	voice   voice
	n       int
	input   string // audio, text or unasked
	ctx     context.Context
	cancel  context.CancelFunc

	said    string // the player's words
	unasked reason // why she speaks by herself, or ""
	fixed   string // a line of her own that needs no model

	th      *thought  // what she says here, or nil
	apart   bool      // her mind goes on without this turn
	eof     bool      // nothing more comes from her mind
	asked   bool      // she has looked at the window
	moved   bool      // she has written a line for her body
	lingers time.Time // a turn of her body alone lasts until then
	hold    int       // keeps her hands still until it is clear what the player wants

	done  bool
	wrong wrong
	start time.Time
	ms    map[string]int // when each stage was reached, counted from start
}

// wrong is what went wrong in a turn, for the page and for what is written down.
type wrong struct {
	kind   wire.Failure
	op     string // what was being done
	status int    // the service's answer, as HTTP counts
	model  string
}

// newTurn begins the next turn and ends the one before. Another number than
// the next one is refused.
func (c *Conversation) newTurn(n int, input string) bool {
	if n != c.last+1 {
		return false
	}
	hold := 0
	if input != "unasked" {
		// From here until it is clear what the player wants she makes no move.
		hold = c.hold.on(c.acting())
	}
	c.finish(true, "barge")
	c.last = n
	ctx, cancel := context.WithCancel(context.Background())
	t := &turn{c: c, n: n, input: input, ctx: ctx, cancel: cancel, start: time.Now(), ms: map[string]int{}, hold: hold}
	t.hearing = hearing{hub: c.hub, by: c.Providers, ctx: ctx, to: t}
	t.voice = voice{hub: c.hub, by: c.Providers, ctx: ctx, to: t, turn: n, whole: c.NoStream,
		ready: map[int]int{}, streamed: map[int]bool{}}
	c.t = t
	return true
}

// begins opens a turn in which the player speaks.
func (c *Conversation) begins(m wire.Talk) {
	if m.Rate < 8000 || m.Rate > 48000 || m.Turn != c.last+1 {
		return
	}
	var before []byte
	if t := c.t; m.More && t.goesOnWith(m.Rate) {
		before = t.hearing.audio
		if t.th != nil {
			t.th.turn.Forget()
		}
	}
	c.newTurn(m.Turn, "audio")
	c.t.hearing.begins(m.Rate, before)
	c.state(wire.Listening)
}

// Speech this soon after a hands-free turn ended was only a pause, even
// if she has begun to answer. The end itself is noticed about 0.7 s late.
const goesOn = 1500 * time.Millisecond

// goesOnWith says whether speech that begins now belongs to what was said in
// this turn.
func (t *turn) goesOnWith(rate int) bool {
	if t == nil || t.done || t.input != "audio" || t.hearing.rate != rate || t.apart {
		return false
	}
	_, answered := t.ms["firstAudible"]
	return !answered || !t.hearing.listening && time.Since(t.start) < goesOn
}

// endpoint: the player has finished speaking.
func (c *Conversation) endpoint(t *turn) {
	if !t.hearing.listening {
		return
	}
	t.hearing.listening = false
	// Latency stages count from the endpoint.
	t.start = time.Now()
	t.mark("endpoint")
	if t.hearing.tooShort() {
		c.finish(false, "empty")
		return
	}
	c.state(wire.Thinking)
	t.hearing.ends()
}

// types is a turn that is typed.
func (c *Conversation) types(m wire.Text) {
	if n := len([]rune(m.Text)); n == 0 || n > maxTextRune || !c.newTurn(m.Turn, "text") {
		return
	}
	c.t.mark("endpoint")
	c.state(wire.Thinking)
	c.respond(c.t, m.Text)
}

// ---- what its hearing and its voice ask of a turn: see hearer and speaker --------

// mark notes when a stage was reached first.
func (t *turn) mark(stage string) {
	if _, ok := t.ms[stage]; !ok {
		t.ms[stage] = t.since()
	}
}

func (t *turn) since() int { return int(time.Since(t.start).Milliseconds()) }

func (t *turn) newest() bool { return t.c.t == t }

func (t *turn) going() bool { return t.c.t == t && !t.done }

// early is what was heard so far: attention may begin with it.
func (t *turn) early(words string) {
	if t.c.window.on {
		t.c.mind.Early(t.ctx, words, t.c.learner.about())
	}
}

// heard is all that the player has said.
func (t *turn) heard(words string) {
	if words == "" {
		t.c.finish(false, "empty")
		return
	}
	t.c.respond(t, words)
}

func (t *turn) fail(err error) { t.c.fail(err) }

// fails notes what went wrong.
func (t *turn) fails(err error) wrong {
	t.wrong.kind, t.wrong.model = wire.Other, ""
	if e := (*provider.Error)(nil); errors.As(err, &e) {
		t.wrong = wrong{wire.Failure(e.Kind), e.Op, e.Status, e.Model}
		// Status and our own message, scrubbed of the key.
		log.Printf("turn %d: %s", t.n, e.Log())
	}
	return t.wrong
}

func (t *turn) speaks() { t.c.state(wire.Speaking) }

func (t *turn) heardAll() { t.c.maybeDone() }

// ---- what the conversation asks of it ----------------------------------------------

// thinks is the number of the thought in this turn, or 0.
func (t *turn) thinks() int {
	if t == nil || t.th == nil {
		return 0
	}
	return t.th.turn.ID
}

// A remark of her own that would start later than this after the change
// is about something the player has left behind.
const remarkLate = 8 * time.Second

// late says that a remark of her own has missed its moment.
func (t *turn) late() bool {
	return t.unasked.own() && t.voice.presented == 0 && !t.voice.playing && time.Since(t.start) > remarkLate
}

// waits is how long the player has waited for the first word about a picture,
// or 0.
func (t *turn) waits() time.Duration {
	if t.asked && !t.apart && t.th != nil && len(t.voice.clauses) == 0 {
		return time.Since(t.start)
	}
	return 0
}
