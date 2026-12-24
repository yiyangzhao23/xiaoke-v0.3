package journal

import (
	"sync"

	"xiaoke/internal/mind"
	"xiaoke/internal/wire"
)

// Notes is what one conversation adds to a record. Her mind's steps come from
// goroutines of their own, and may come after the page's turn is over; a turn
// is written when both have ended. A nil *Notes writes nothing.
type Notes struct {
	to    *Record
	talk  int
	mu    sync.Mutex
	steps map[int][]map[string]any // by thought, not written yet
	cost  map[int]float64
	over  map[int]bool           // thoughts that have ended
	turns map[int]map[string]any // by thought: pages' turns that wait for it
}

// Begin gives the notes of a new talk. Without a record they write nothing.
func (r *Record) Begin() *Notes {
	if r == nil {
		return nil
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	r.talk++
	return &Notes{to: r, talk: r.talk, steps: map[int][]map[string]any{}, cost: map[int]float64{}, over: map[int]bool{}, turns: map[int]map[string]any{}}
}

// Step takes a step of her thinking.
func (n *Notes) Step(s mind.Step) {
	if n == nil || s.Kind == "fold" {
		return
	}
	x := map[string]any{"kind": s.Kind, "ms": s.At.Milliseconds()}
	put := func(name string, v any, there bool) {
		if there {
			x[name] = v
		}
	}
	put("who", s.Who, s.Who != "")
	put("model", s.Model, s.Model != "")
	put("text", s.Text, s.Text != "")
	put("took", s.Took.Milliseconds(), s.Took > 0)
	put("cost", s.Cost, s.Cost > 0)
	if s.About != "" {
		x["about"], x["p"], x["yes"] = s.About, s.P, s.Yes
	}
	if r := s.Reply; r != nil {
		// As she wrote it: words, lines for her body and drawings in one.
		x["text"], x["in"], x["out"], x["cached"] = r.Text, r.In, r.Out, r.Cached
		put("host", r.Host, r.Host != "")
		var calls []map[string]string
		for _, c := range r.Calls {
			calls = append(calls, map[string]string{"name": c.Name, "args": string(c.Args)})
		}
		put("calls", calls, calls != nil)
	}
	put("failed", Why(s.Err), s.Err != nil)
	n.mu.Lock()
	defer n.mu.Unlock()
	if n.steps == nil {
		return
	}
	n.steps[s.Turn] = append(n.steps[s.Turn], x)
	n.cost[s.Turn] += s.Cost
	if s.Kind == "end" {
		n.over[s.Turn] = true
		if t := n.turns[s.Turn]; t != nil {
			n.write(s.Turn, t)
		}
	}
}

// Turn takes what the page's turn was. thought is 0 if she did not think.
func (n *Notes) Turn(thought int, t map[string]any) {
	if n == nil {
		return
	}
	n.mu.Lock()
	defer n.mu.Unlock()
	if n.steps == nil {
		return
	}
	// A thought that asked for a second turn has given its steps to the first.
	if thought == 0 || n.over[thought] || n.turns[thought] != nil {
		n.write(thought, t)
		return
	}
	n.turns[thought] = t
}

func (n *Notes) write(thought int, t map[string]any) {
	if thought != 0 {
		t["thought"], t["cost_thinking"], t["steps"] = thought, n.cost[thought], n.steps[thought]
		if n.over[thought] {
			delete(n.steps, thought)
			delete(n.cost, thought)
			delete(n.turns, thought)
		}
	}
	n.line("turn", t)
}

// Began is the moment at which a line of hers for her body began, on the page:
// ms counts like those of the turn.
func (n *Notes) Began(m wire.Began, thought, ms int) {
	if n != nil {
		n.of(m.Turn, thought, map[string]any{"kind": "began", "text": Short(m.Line), "clause": m.Clause, "ms": ms})
	}
}

// Felt is what her body reported about itself.
func (n *Notes) Felt(turn, thought int, m wire.Pose) {
	if n == nil {
		return
	}
	x := map[string]any{"kind": "felt"}
	if m.Now != "" {
		x["now"] = m.Now
	}
	if m.Cannot != "" {
		x["cannot"] = m.Cannot
	}
	if m.Noticed != "" {
		x["noticed"] = m.Noticed
	}
	n.of(turn, thought, x)
}

// of puts it with what she thought in that turn, and else in a line of its own.
func (n *Notes) of(turn, thought int, x map[string]any) {
	n.mu.Lock()
	defer n.mu.Unlock()
	if thought != 0 && n.steps[thought] != nil {
		n.steps[thought] = append(n.steps[thought], x)
		return
	}
	x["turn"] = turn
	n.line(x["kind"].(string), x)
}

// Microphone is another microphone, or one that is away.
func (n *Notes) Microphone(name, why string) {
	if n != nil {
		n.line("mic", map[string]any{"name": Short(name), "why": Short(why)})
	}
}

// Window is a window that is shared from now on, or no longer. Not which one.
func (n *Notes) Window(on bool) {
	if n != nil {
		n.line("watch", map[string]any{"open": on})
	}
}

// Camera notes only that it was on or off; no picture is ever kept.
func (n *Notes) Camera(on bool) {
	if n != nil {
		n.line("camera", map[string]any{"open": on})
	}
}

// Mark is the player's own word on a turn. It may come twice: at the press,
// and again with a sentence.
func (n *Notes) Mark(turn int, text string) {
	if n == nil || turn <= 0 {
		return
	}
	n.line("mark", map[string]any{"turn": turn, "text": text})
}

// Round is one round of working out a movement.
func (n *Notes) Round(x map[string]any) {
	if n != nil {
		n.line("compose", x)
	}
}

// line writes one line of this kind.
func (n *Notes) line(kind string, x map[string]any) {
	x["kind"], x["talk"] = kind, n.talk
	n.to.put(x)
}

// Close writes what still waited for its end.
func (n *Notes) Close() {
	if n == nil {
		return
	}
	n.mu.Lock()
	defer n.mu.Unlock()
	for th, t := range n.turns {
		n.write(th, t)
		delete(n.steps, th)
	}
	for th, steps := range n.steps {
		if len(steps) > 0 {
			n.line("turn", map[string]any{"thought": th, "cost_thinking": n.cost[th], "steps": steps})
		}
	}
	n.steps = nil
}
