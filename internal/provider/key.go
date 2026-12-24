// The question whether a key is good. It costs nothing.

package provider

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"
)

// Check asks the service whether a key is good, and what it may still spend:
// nil when it has no limit of its own. It costs nothing.
func (c *Client) Check(ctx context.Context, key string) (left *float64, err error) {
	const op = "key"
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.account()+"/key", nil)
	if err != nil {
		return nil, &Error{Op: op, Kind: KindRequest, Err: errors.New("bad address")}
	}
	req.Header.Set("Authorization", "Bearer "+key)
	resp, err := c.http().Do(req)
	if err != nil {
		return nil, classify(op, ctx, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, &Error{Op: op, Kind: statusKind(resp.StatusCode), Status: resp.StatusCode, secret: key}
	}
	var out struct {
		Data struct {
			Left *float64 `json:"limit_remaining"`
		} `json:"data"`
	}
	if json.NewDecoder(io.LimitReader(resp.Body, 64<<10)).Decode(&out) != nil {
		return nil, &Error{Op: op, Kind: KindResponse, Err: errors.New("bad answer")}
	}
	return out.Data.Left, nil
}
