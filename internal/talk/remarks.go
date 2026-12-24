package talk

import (
	"context"
	"errors"
	"fmt"
	"time"

	"xiaoke/internal/companion"
	"xiaoke/internal/provider"
	"xiaoke/internal/talk/journal"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/wire"
)

const judgeWait = 4 * time.Second

var levelAtFirst = companion.Levels[string(wire.Normal)]

// remark is something that she would like to say about the window by herself.
type remark struct {
	why    reason // or ""
	at     time.Time
	before []byte // what she looked at before, for a reason of her own
	facts  companion.Facts
	run    int
}

// remarks finds out what is worth a word, and keeps count of what she has said.
// How much is allowed stands in internal/companion/gate.go.
type remarks struct {
	*hub
	window *window
	// ask is the judging model, or nil: then she never remarks on anything.
	ask     func(ctx context.Context, before, action, now []byte, f companion.Facts) (companion.Verdict, error)
	trace   journal.Trace
	talking func() bool // a turn goes on
	level   companion.Level

	now     remark    // that waits for the page's leave
	judging bool      // a question to the judging model is under way
	run     int       // counts the resets, so that late answers are dropped
	spoke   time.Time // when she last said something
	offered time.Time // when she last offered help
	offers  int       // how often, to take the lines in turn
}

// reset drops what she wanted to say: it was for another window or level.
func (r *remarks) reset() {
	r.run++
	r.now.why, r.now.before, r.judging = "", nil, false
}

// take gives what she would like to say, which then no longer waits.
func (r *remarks) take() remark {
	w := r.now
	r.now.why, r.now.before = "", nil
	return w
}

// holds says whether the window and the level are still those of the remark.
func (r *remarks) holds(w remark) bool { return w.run == r.run }

// said: she has said something, and why.
func (r *remarks) said(why reason) {
	r.spoke = time.Now()
	if why == offer {
		r.offered = r.spoke
		r.offers++
	}
}

func (r *remarks) offer() string { return lines.Offers[r.offers%len(lines.Offers)] }

// resumed says that play has been going on again for so long that a word
// about what happened before would disturb it.
func (r *remarks) resumed() bool {
	return !r.level.Fights && r.window.eyes.Running(time.Now()) >= companion.Restless
}

// sees takes a picture that has come to rest, and the one before it.
func (r *remarks) sees(before, pic []byte, facts companion.Facts, now time.Time) {
	if r.level.Offer(facts, time.Since(r.offered), time.Since(r.spoke)) {
		if r.now.why == offer && now.Sub(r.now.at) < urgeLasts {
			return // the page has not answered yet
		}
		r.now.why, r.now.at = offer, now
		r.send(wire.Urge{})
		return
	}
	if r.ask != nil && !r.judging && r.level.May(facts, time.Since(r.spoke)) {
		r.judge(before, pic, facts, now)
	}
}

// judge asks whether what came to rest in the picture at this time is worth a
// word, and if so the page for a turn.
func (r *remarks) judge(before, pic []byte, facts companion.Facts, now time.Time) {
	r.judging = true
	run := r.run
	var action []byte // the judge gets it only for the end of action
	if facts.Ended {
		action = r.window.eyes.Action(now)
	}
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), judgeWait)
		defer cancel()
		v, err := r.ask(ctx, before, action, pic, facts)
		r.post(func() {
			if r.run != run {
				return
			}
			r.judging = false
			why, ok := r.level.Speaks(v)
			drop := r.resumed()
			r.trace.Put(map[string]any{"look": v, "failed": err != nil, "why": why, "resumed": drop, "ms": time.Since(now).Milliseconds()})
			if e := (*provider.Error)(nil); errors.As(err, &e) && e.Kind == provider.KindBudget {
				r.send(wire.Capped{})
				return
			}
			if err != nil || !ok || drop || r.talking() {
				return // an error is silence too
			}
			// The page knows whether the player is typing or talking: it
			// starts the turn, or does not.
			r.now = remark{reason(why), now, before, facts, run}
			r.send(wire.Urge{})
		})
	}()
}

// words tell her mind what has happened, although nobody has asked.
func (w remark) words() string {
	what := "画面上像是刚发生了一件值得一提的事"
	if w.why == stuck {
		what = "对方像是在这里卡住了"
	}
	return fmt.Sprintf("对方在玩，没有对你说话。%s，也可能不是。%s最后一张图是此刻。想说就只说一句短的，只说看得见的，不说答案；没什么可说就什么都不写。这一次别动鼠标。", what, w.facts.Words())
}
