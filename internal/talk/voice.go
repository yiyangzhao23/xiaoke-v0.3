package talk

import (
	"context"
	"errors"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"xiaoke/internal/provider"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/wire"
)

// speaker is what a voice needs of its turn.
type speaker interface {
	mark(stage string)
	since() int            // ms since the turn began
	newest() bool          // no other turn has begun; this one may be over
	going() bool           // the turn is not over
	speaks()               // her first clause plays
	heardAll()             // perhaps: what was made so far has been heard
	fail(err error)        // the turn cannot go on
	fails(err error) wrong // it can, but this went wrong
}

// voice is what a turn has of her voice: her words on their way from what she
// writes to what was heard. They are cut into clauses; each is made by a request
// of its own, at most one ahead of the one that plays.
type voice struct {
	*hub
	by    lines.Providers
	ctx   context.Context
	to    speaker
	turn  int
	whole bool // a clause plays only when all of it is made

	pending   string // written, and not yet cut into clauses
	pendingAt time.Time
	clauses   []string

	started  int          // requests, in the order of the clauses
	ready    map[int]int  // samples of each clause that is made
	streamed map[int]bool // clauses whose first sound has arrived

	presented int // clauses that were played, which is the number of the next
	playing   bool
	open      bool   // the length of the one that plays is not known yet
	cursor    int    // its samples that were heard
	heard     string // as far as whole clauses were played

	silent bool  // no voice from here on: her words are read
	lost   error // why a clause cannot be spoken, the first one of them
	lostAt int

	times [][6]int // [clause, characters, request, first byte, done, leading silence] ms
}

// writes takes more of her words, not yet to be spoken.
func (v *voice) writes(text string) {
	if v.pending == "" {
		v.pendingAt = time.Now()
	}
	v.pending += text
}

// cut takes what can be spoken now from what has been written. It never
// cuts an address or a number at a boundary of length or time.
func (v *voice) cut(least int, all bool) (out []string) {
	start, count := 0, 0
	for i, r := range v.pending {
		count++
		strong := strings.ContainsRune("。！？!?；", r)
		comma := (r == '，' || r == ',') && count-1 >= least
		safe := r == ' ' || r > 127
		if strong || comma || safe && count >= 18 {
			end := i + utf8.RuneLen(r)
			out = append(out, v.pending[start:end])
			start, count = end, 0
			v.pendingAt = time.Now()
		}
	}
	v.pending = v.pending[start:]
	// Nothing more has come for a while: say what is here, if it is enough
	// to sound like speech.
	if last, _ := utf8.DecodeLastRuneInString(v.pending); count >= least && (last == ' ' || last > 127) && time.Since(v.pendingAt) >= 220*time.Millisecond {
		out = append(out, v.pending)
		v.pending, v.pendingAt = "", time.Now()
	}
	if all && v.pending != "" {
		out = append(out, v.pending)
		v.pending = ""
	}
	return out
}

// says has these clauses spoken after those before.
func (v *voice) says(clauses []string) {
	for _, text := range clauses {
		if len(v.clauses) == 0 {
			v.to.mark("firstClause")
		}
		v.send(wire.Clause{Turn: v.turn, Clause: len(v.clauses), Text: text})
		v.clauses = append(v.clauses, text)
	}
	v.make()
}

// make has clauses spoken: at most one ahead of the one playing or next to play.
func (v *voice) make() {
	if v.silent {
		for ; v.presented < len(v.clauses); v.presented++ {
			v.heard += v.clauses[v.presented]
		}
		return
	}
	for v.started < len(v.clauses) && v.started <= v.presented+1 {
		i, text := v.started, v.clauses[v.started]
		v.started++
		line := len(v.times)
		v.times = append(v.times, [6]int{i, len([]rune(text)), v.to.since(), -1, -1, -1})
		if i == 0 {
			v.to.mark("ttsRequest")
		}
		go v.speak(i, line, text)
	}
}

// speak has one clause spoken and hands the sound on while it still comes in.
// line is its place in v.times.
func (v *voice) speak(i, line int, text string) {
	samples, lead := 0, -1
	err := v.by.Speak(v.ctx, text, func(pcm []int16) {
		if v.ctx.Err() != nil {
			return
		}
		if samples == 0 {
			// The clause may start playing from its first samples.
			v.post(func() { v.arrives(i, line) })
		}
		if k := slices.IndexFunc(pcm, audible); lead < 0 && k >= 0 {
			lead = samples + k
		}
		samples += len(pcm)
		v.sound(v.turn, i, pcm)
	})
	if err == nil && samples == 0 {
		err = &provider.Error{Op: "tts", Kind: provider.KindResponse, Err: errors.New("empty audio")}
	}
	v.post(func() {
		if !v.to.going() || v.silent {
			return
		}
		if err != nil {
			v.unvoiced(i, err)
			return
		}
		if i == 0 {
			v.to.mark("ttsDone")
		}
		v.times[line][4] = v.to.since()
		if lead >= 0 {
			v.times[line][5] = lead * 1000 / provider.Rate
		}
		v.voiced(i, samples)
	})
}

// audible: a hundredth of full loudness. What comes before is silence.
func audible(v int16) bool { return v > 327 || v < -327 }

// arrives: the first sound of a clause is here.
func (v *voice) arrives(i, line int) {
	if !v.to.newest() {
		return
	}
	v.times[line][3] = v.to.since()
	if i == 0 {
		v.to.mark("ttsFirstByte")
	}
	if v.to.going() {
		v.streamed[i] = true
		v.play()
	}
}

// voiced: all the sound of a clause is there, and its length is known.
func (v *voice) voiced(i, samples int) {
	v.ready[i] = samples
	if !v.playing || !v.open || v.presented != i {
		v.play()
		return
	}
	v.open = false
	v.send(wire.Length{Turn: v.turn, Clause: i, Samples: samples})
	if v.cursor >= samples {
		v.advance()
	}
}

// play has the page play the next clause, if it can and nothing plays.
func (v *voice) play() {
	if v.playing || v.presented >= len(v.clauses) {
		return
	}
	samples, ok := v.ready[v.presented]
	if !ok {
		if v.whole || !v.streamed[v.presented] {
			return
		}
		samples = wire.Live
	}
	v.playing, v.open, v.cursor = true, !ok, 0
	if v.presented == 0 {
		v.to.mark("play")
		v.to.speaks()
	}
	v.send(wire.Play{Turn: v.turn, Clause: v.presented, Samples: samples})
}

// played: the page has played a clause as far as this.
func (v *voice) played(clause, samples int) {
	if !v.playing || clause != v.presented {
		return
	}
	known, ok := v.ready[v.presented]
	if samples < v.cursor || ok && samples > known {
		return
	}
	if v.cursor = samples; ok && !v.open && v.cursor == known {
		v.advance()
	}
}

// advance moves past a clause the page presented whole.
func (v *voice) advance() {
	v.playing = false
	v.heard += v.clauses[v.presented]
	v.presented++
	if v.mute(); v.silent {
		return
	}
	v.make()
	v.play()
	v.to.heardAll()
}

// ---- without a voice ------------------------------------------------------------

// unvoiced: a clause cannot be spoken. What sounds before it is heard to its
// end, and from there on her words are read. Without a key, without money and
// at the player's limit there will be no more words either.
func (v *voice) unvoiced(i int, err error) {
	var e *provider.Error
	if errors.As(err, &e) {
		switch e.Kind {
		case provider.KindAuth, provider.KindNoKey, provider.KindMoney, provider.KindBudget:
			v.to.fail(err)
			return
		}
	}
	if v.lost == nil || i < v.lostAt {
		v.lost, v.lostAt = err, i
	}
	v.mute()
}

// mute leaves the rest of her words to be read, once it is the turn of a
// clause that cannot be spoken.
func (v *voice) mute() {
	if v.silent || v.lost == nil || v.presented < v.lostAt {
		return
	}
	why := v.to.fails(v.lost)
	v.send(wire.Mute{Turn: v.turn, Why: why.kind, Model: why.model})
	v.silence()
}

// silence: nothing more of this turn is spoken, and what she writes counts as
// said, since the player reads it.
func (v *voice) silence() {
	v.silent, v.playing = true, false
	v.make()
	v.to.heardAll()
}
