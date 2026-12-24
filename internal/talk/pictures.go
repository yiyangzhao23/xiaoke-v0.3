package talk

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"xiaoke/internal/compose"
	"xiaoke/internal/wire"
)

// How long the page has for one picture. Up to four of her have to be drawn
// for the mirror: 4 to 7 s in a browser without a graphics card, on a busy computer.
const (
	fetchWait  = 3 * time.Second
	firstWait  = 10 * time.Second // her first look at the player, for which nobody waits
	mirrorWait = 8 * time.Second
	triedWait  = 20 * time.Second // the page ends it after 15
)

var (
	errNotShared = errors.New("the player does not show that")
	errNoPicture = errors.New("the page sent no picture")
)

// her stands for what the page draws or tries itself, in place of a source
// that the player opens.
const her wire.Source = ""

// pictures asks the page for pictures, and for tries of a movement. Each has a
// number, so an answer to an earlier request is never taken for this one. Any
// goroutine may ask; the answers are taken in the loop.
type pictures struct {
	*hub
	open     func(of wire.Source) bool // the player shows her that now
	last     int                       // the newest number
	awaiting map[int]awaited
}

type awaited struct {
	got chan answer
	of  wire.Source
}

// answer is what the page sent, or why there is nothing.
type answer struct {
	jpeg   []byte
	cannot string     // what her body did not do, for a picture of her
	came   wire.Tried // what came of a line that she practised
	err    error
}

// window is the shared window as it is now, or a part of it in full resolution:
// left, top, right, bottom in thousandths.
func (p *pictures) window(ctx context.Context, part []int) ([]byte, error) {
	return p.shot(ctx, wire.Window, part, false, fetchWait)
}

// shot is a picture from the window or the camera; small, for one that goes
// along with what the player says.
func (p *pictures) shot(ctx context.Context, of wire.Source, part []int, small bool, wait time.Duration) ([]byte, error) {
	a := p.ask(ctx, func(id int) wire.Message { return wire.Look{ID: id, Of: of, Small: small, Part: part} }, of, wait)
	return a.jpeg, a.err
}

// mirror is a picture of her: as she stands now, or as she would look doing a
// line; and what of it her body could not do, or "".
func (p *pictures) mirror(ctx context.Context, line string) ([]byte, string, error) {
	a := p.ask(ctx, func(id int) wire.Message { return wire.Mirror{ID: id, Line: line} }, her, mirrorWait)
	return a.jpeg, a.cannot, a.err
}

// practise has the page try a line, or a program, where nobody sees it.
func (p *pictures) practise(ctx context.Context, line json.RawMessage, program string) (compose.Tried, error) {
	if program != "" {
		line = nil
	}
	a := p.ask(ctx, func(id int) wire.Message { return wire.Practise{ID: id, Line: line, Program: program} }, her, triedWait)
	return compose.Tried{Line: a.came.Line, Text: a.came.Text, Failed: a.came.Failed}, a.err
}

func (p *pictures) ask(ctx context.Context, with func(id int) wire.Message, of wire.Source, wait time.Duration) answer {
	ctx, cancel := context.WithTimeout(ctx, wait)
	defer cancel()
	got := make(chan answer, 1)
	id := 0
	p.post(func() {
		if !p.open(of) {
			got <- answer{err: errNotShared}
			return
		}
		p.last++
		id = p.last
		if p.awaiting == nil {
			p.awaiting = map[int]awaited{}
		}
		p.awaiting[id] = awaited{got, of}
		p.send(with(id))
	})
	defer p.post(func() { delete(p.awaiting, id) })
	select {
	case a := <-got:
		return a
	case <-p.stopped:
		return answer{err: errNoPicture}
	case <-ctx.Done():
		return answer{err: ctx.Err()}
	}
}

// arrived takes a picture from the page, behind its number.
func (p *pictures) arrived(b []byte) {
	if id, pic, ok := wire.Number(b); ok && len(pic) > 0 {
		p.settle(int(id), answer{jpeg: pic})
	}
}

// answered takes the other answers of the page.
func (p *pictures) answered(m wire.Message) {
	switch m := m.(type) {
	case wire.Looked:
		p.settle(m.ID, answer{err: errNoPicture})
	case wire.Mirrored:
		a := answer{jpeg: m.JPEG, cannot: m.Cannot}
		if len(m.JPEG) == 0 {
			a.err = errNoPicture
		}
		p.settle(m.ID, a)
	case wire.Practised:
		p.settle(m.ID, answer{came: m.Came})
	}
}

func (p *pictures) settle(id int, a answer) {
	if w, ok := p.awaiting[id]; ok {
		delete(p.awaiting, id)
		if !p.open(w.of) { // the player has ended it meanwhile
			a = answer{err: errNotShared}
		}
		w.got <- a
	}
}
