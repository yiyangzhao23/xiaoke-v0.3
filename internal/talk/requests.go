package talk

import (
	"context"
	"encoding/base64"
	"time"

	"xiaoke/internal/wire"
	"xiaoke/internal/world"
)

const permitWithin = 3 * time.Minute

// requests are what the page asks the player on her behalf. Nothing but the
// click on one is a yes: no spoken word, and no model.
type requests struct {
	*hub
	system func(ask bool) bool // see Parts.Permit
	waits  func(on bool)       // from now on, or no longer, a click is waited for

	last      int
	shown     *request
	asking    chan bool // the player's leave to put the system's question
	permitted bool
}

type request struct {
	id  int
	yes chan bool
}

// act shows a request to use the mouse and waits for the click on it.
func (r *requests) act(ctx context.Context, card world.Card) bool {
	return r.show(ctx, func(id int) wire.Message {
		m := wire.Act{State: wire.Confirm, ID: id, Task: card.Task, How: card.How, Texts: card.Texts,
			Click: card.Aims, Picture: "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(card.Picture)}
		if card.Aims {
			m.X, m.Y = 100*card.At.X, 100*card.At.Y
		}
		return m
	}, wire.Act{State: wire.Off})
}

// browse shows the whole address she would open, and waits for the click.
func (r *requests) browse(ctx context.Context, url string) bool {
	return r.show(ctx, func(id int) wire.Message { return wire.Browse{ID: id, URL: url} }, wire.Browse{})
}

// show shows a request, and takes it away again if it was not answered.
func (r *requests) show(ctx context.Context, with func(id int) wire.Message, away wire.Message) bool {
	q := &request{yes: make(chan bool, 1)}
	r.post(func() {
		r.last++
		q.id = r.last
		r.shown = q
		r.send(with(q.id))
	})
	yes := false
	select {
	case yes = <-q.yes:
	case <-ctx.Done():
	case <-r.stopped:
	}
	r.post(func() {
		if r.shown == q {
			r.shown = nil
		}
		if !yes || ctx.Err() != nil {
			r.send(away)
		}
	})
	return yes && ctx.Err() == nil
}

// yes is the player's click on the request that is shown. It counts once.
func (r *requests) yes(id int) {
	if q := r.shown; q != nil && q.id == id {
		r.shown = nil
		q.yes <- true
	}
}

// no is a no to whatever is asked.
func (r *requests) no() {
	r.decide(false)
	if q := r.shown; q != nil {
		r.shown = nil
		q.yes <- false
	}
}

// agreed: the system may ask.
func (r *requests) agreed() { r.decide(true) }

func (r *requests) decide(may bool) {
	if r.asking != nil {
		r.asking <- may
		r.asking = nil
	}
}

// permit gets the system's leave to use the mouse and see the screen. The
// player reads first why the system will ask.
func (r *requests) permit(ctx context.Context) bool {
	known := false
	r.within(func() { known = r.permitted })
	if r.system == nil || known {
		return true
	}
	ok := r.system(false) || r.permitNow(ctx)
	r.within(func() { r.permitted = ok })
	return ok && ctx.Err() == nil
}

// permitNow asks the player, and then has the system ask.
func (r *requests) permitNow(ctx context.Context) bool {
	r.waits(true)
	defer r.waits(false)
	wait, cancel := context.WithTimeout(ctx, permitWithin)
	defer cancel()
	may := make(chan bool, 1)
	r.post(func() {
		r.asking = may
		r.send(wire.Act{State: wire.Permit})
	})
	agreed := false
	select {
	case agreed = <-may:
	case <-wait.Done():
	case <-r.stopped:
	}
	ok := agreed
	if agreed {
		for ok = r.system(true); !ok && wait.Err() == nil; ok = r.system(false) {
			select {
			case <-time.After(time.Second):
			case <-wait.Done():
			}
		}
	}
	r.post(func() {
		if r.asking == may {
			r.asking = nil
		}
		state := wire.Off
		if agreed && !ok && ctx.Err() == nil {
			state = wire.Blocked // the page says how to allow it
		}
		r.send(wire.Act{State: state})
	})
	return ok
}
