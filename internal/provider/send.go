// One request to a service, for every kind of answer: asked of the meter first,
// tried once more when that may help. What the answer says is read by the caller.

package provider

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"
)

// mostRefused is how much is read of a refusal, in bytes.
const mostRefused = 64 << 10

// do sends one request with a first-byte deadline, retrying a transient
// failure once. Every attempt is metered by itself.
func (c *Client) do(ctx context.Context, op string, slot Slot, path string, fields map[string]any) (*answer, error) {
	fields["model"] = slot.ID
	for k, v := range slot.Options {
		fields[k] = v
	}
	body, err := json.Marshal(fields)
	if err != nil {
		return nil, &Error{Op: op, Kind: KindRequest, Err: err}
	}
	return c.send(ctx, op, slot, path, "application/json", body)
}

// send is do with a body that is ready. kind is its content type.
func (c *Client) send(ctx context.Context, op string, slot Slot, path, kind string, body []byte) (*answer, error) {
	var last *Error
	for range 2 {
		if ctx.Err() != nil {
			return nil, classify(op, ctx, ctx.Err())
		}
		key, err := slot.Key()
		if (err != nil || key == "") && !slot.Open {
			return nil, &Error{Op: op, Kind: KindNoKey, Err: err}
		}
		settle := func(float64, bool) {}
		if c.Meter != nil {
			if settle, err = c.Meter.Allow(strings.TrimSpace(op+" "+c.Purpose), slot.ID, slot.Most); err != nil {
				return nil, classify(op, ctx, err)
			}
		}
		a := &attempt{c: c, ctx: ctx, op: op, slot: slot, key: key, bill: newBill(slot, settle, c.Told), came: make(chan head, 1)}
		if err := a.begin(path, kind, body); err != nil {
			return nil, err
		}
		got, failed := a.wait()
		if failed == nil {
			return got, nil
		}
		last = failed
		last.secret = key
		a.bill.ends(last.Kind)
		if slot.Once || !last.transient() || ctx.Err() != nil {
			break
		}
	}
	return nil, last
}

// attempt is one request on its way, until the head of its answer is there.
type attempt struct {
	c      *Client
	ctx    context.Context // of whoever wants the answer
	op     string
	slot   Slot
	key    string
	bill   *bill
	cancel func() // ends the request itself
	came   chan head
}

// head is the beginning of an answer, or why there is none.
type head struct {
	*http.Response
	err error
}

// begin sends the request. It does not end with ctx: only the head of the
// answer has the number that the price is asked by, so a request broken off
// before goes on until that is there.
func (a *attempt) begin(path, kind string, body []byte) error {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(a.ctx), or(a.c.Total, 60*time.Second)+a.slot.wait())
	a.cancel = cancel
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, a.slot.Base+path, bytes.NewReader(body))
	if err != nil {
		cancel()
		a.bill.books(0, true)
		return &Error{Op: a.op, Kind: KindRequest, Err: errors.New("bad address")}
	}
	if a.key != "" {
		req.Header.Set("Authorization", "Bearer "+a.key)
	}
	req.Header.Set("Content-Type", kind)
	go func() { r, err := a.c.http().Do(req); a.came <- head{r, err} }()
	return nil
}

// wait gives the open answer, or why there is none, no later than the
// deadline for the first byte.
func (a *attempt) wait() (*answer, *Error) {
	timer := time.NewTimer(or(a.slot.wait(), or(a.c.FirstByte, 10*time.Second)))
	defer timer.Stop()
	select {
	case h := <-a.came:
		switch {
		case h.err != nil:
			a.over(h)
			return nil, classify(a.op, a.ctx, h.err)
		case h.StatusCode != http.StatusOK:
			said, _ := io.ReadAll(io.LimitReader(h.Body, mostRefused))
			a.over(h)
			return nil, refusal(a.op, a.slot, h.StatusCode, said)
		}
		return a.answer(h), nil
	case <-a.ctx.Done():
		go a.abandoned()
		return nil, classify(a.op, a.ctx, a.ctx.Err())
	case <-timer.C:
		go a.abandoned()
		return nil, &Error{Op: a.op, Kind: KindTimeout, Err: errors.New("no answer in time")}
	}
}

// answer hands the open response on. From now on it ends with ctx.
func (a *attempt) answer(h head) *answer {
	stop := context.AfterFunc(a.ctx, a.cancel)
	return &answer{Response: h.Response, bill: a.bill, cancel: func() { stop(); a.cancel() },
		settle: func(cost float64) { a.bill.books(cost, true) },
		unpaid: func() { go a.c.price(a.slot, a.key, h.Header.Get(numbered), a.bill.books) }}
}

// over closes an answer that nobody wants, or a refusal.
func (a *attempt) over(h head) {
	switch {
	case h.err != nil:
		a.bill.books(0, false) // it may have been served
	case h.StatusCode != http.StatusOK:
		io.Copy(io.Discard, io.LimitReader(h.Body, mostRefused))
		h.Body.Close()
		a.bill.books(0, true) // a refused request is not billed
	default:
		h.Body.Close()
		a.cancel()
		a.c.price(a.slot, a.key, h.Header.Get(numbered), a.bill.books)
	}
	a.cancel()
}

// abandoned: nobody waits any more, but its number may still come.
func (a *attempt) abandoned() {
	timer := time.AfterFunc(or(a.c.FirstByte, 10*time.Second), a.cancel)
	defer timer.Stop()
	a.over(<-a.came)
}
