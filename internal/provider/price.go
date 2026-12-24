// What a request cost: read from its answer, or asked afterwards when it was broken off.
// The record of one request is in request.go.

package provider

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"time"
)

type usage struct {
	In      int      `json:"prompt_tokens"`
	Out     int      `json:"completion_tokens"`
	Cost    *float64 `json:"cost"`
	Details struct {
		Cached int `json:"cached_tokens"`
	} `json:"prompt_tokens_details"`
}

// answer is an open response with what is still owed on it.
type answer struct {
	*http.Response
	cancel func()
	settle func(cost float64) // when it tells its price
	unpaid func()             // and when it ends without
	told   bool
	bill   *bill
}

func (a *answer) close() {
	a.Body.Close()
	a.cancel()
	if !a.told {
		a.unpaid()
	}
	a.bill.ends("")
}

func (a *answer) costs(cost float64) {
	a.told = true
	a.settle(cost)
}

func (a *answer) paid(u *usage) {
	if u == nil {
		return
	}
	a.bill.took(u)
	if u.Cost != nil {
		a.costs(*u.Cost)
	}
}

// numbered is where the head of an answer has the number by which the service
// tells its price afterwards.
const numbered = "X-Generation-Id"

// price asks what a request cost that was broken off. The service knows it
// some seconds later. Until then, and if it never says, it counts as the most
// it can have cost.
func (c *Client) price(slot Slot, key, number string, settle func(float64, bool)) {
	if slot.Service != Account || number == "" {
		settle(0, false)
		return
	}
	for wait := time.Second; wait <= 16*time.Second; wait *= 2 {
		time.Sleep(wait)
		if cost, ok := c.told(slot, key, number); ok {
			settle(cost, true)
			return
		}
	}
	settle(0, false)
}

func (c *Client) told(slot Slot, key, number string) (float64, bool) {
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, slot.Base+"/generation?id="+url.QueryEscape(number), nil)
	if err != nil {
		return 0, false
	}
	req.Header.Set("Authorization", "Bearer "+key)
	resp, err := c.http().Do(req)
	if err != nil {
		return 0, false
	}
	defer resp.Body.Close()
	var out struct {
		Data struct {
			Cost *float64 `json:"total_cost"`
		} `json:"data"`
	}
	if resp.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(resp.Body, 64<<10)).Decode(&out) != nil || out.Data.Cost == nil || *out.Data.Cost < 0 {
		return 0, false
	}
	return *out.Data.Cost, true
}
