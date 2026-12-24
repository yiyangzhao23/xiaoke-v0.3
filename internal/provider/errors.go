// Why a request failed: the kinds of failure, and how each is told from what came back.
// The texts that the player reads for them are not here, but in page/src/texts.

package provider

import (
	"context"
	"encoding/json"
	"errors"
	"net"
	"regexp"
	"strconv"
	"strings"
)

// Kind classifies every failure.
type Kind string

const (
	KindAuth     Kind = "auth"      // the key is wrong or revoked
	KindMoney    Kind = "money"     // no balance, or the key's own limit
	KindModel    Kind = "model"     // the account may not use this model
	KindRate     Kind = "rateLimit" // 429
	KindServer   Kind = "server"    // 5xx
	KindRequest  Kind = "request"   // other 4xx
	KindTimeout  Kind = "timeout"
	KindNetwork  Kind = "network"
	KindResponse Kind = "response" // malformed, cut off or oversized
	KindBudget   Kind = "budget"   // the user's own cap
	KindCanceled Kind = "canceled"
	KindNoKey    Kind = "noKey"
	KindEarWait  Kind = "earWait" // the recognizer is still being fetched
	KindEarNone  Kind = "earNone" // it cannot run on this computer
)

// Error is why a request failed. Its text is for a log, not for the player.
type Error struct {
	Op     string
	Kind   Kind
	Status int
	Model  string // the one that was refused, for KindModel
	Err    error
	secret string // the key the request carried, for Log's scrub only
}

func (e *Error) Error() string {
	s := e.Op + ": " + string(e.Kind)
	if e.Status != 0 {
		s += " HTTP " + strconv.Itoa(e.Status)
	}
	if e.Err != nil {
		s += ": " + e.Err.Error()
	}
	return s
}

// Unwrap gives the cause.
func (e *Error) Unwrap() error { return e.Err }

// Log is the error for a log. The service's own text is never kept, because
// it can echo the key.
func (e *Error) Log() string { return Scrub(e.Error(), e.secret) }

// Transient failures get one retry, and only before any answer was used.
func (e *Error) transient() bool {
	return e.Kind == KindRate || e.Kind == KindServer || e.Kind == KindNetwork || e.Kind == KindTimeout
}

var sk = regexp.MustCompile(`sk-[A-Za-z0-9_\-]*`)

// Scrub replaces every part of key of 4 or more characters, and every sk-…
// token, with "[key]".
func Scrub(text, key string) string {
	for n := len(key); n >= 4; n-- {
		for i := 0; i+n <= len(key); i++ {
			if part := key[i : i+n]; strings.Contains(text, part) {
				text = strings.ReplaceAll(text, part, "[key]")
			}
		}
	}
	return sk.ReplaceAllString(text, "[key]")
}

func classify(op string, ctx context.Context, err error) *Error {
	var ne net.Error
	switch {
	case errors.Is(err, ErrBudget):
		return &Error{Op: op, Kind: KindBudget, Err: err}
	case ctx.Err() == context.Canceled:
		return &Error{Op: op, Kind: KindCanceled, Err: ctx.Err()}
	case ctx.Err() == context.DeadlineExceeded || errors.As(err, &ne) && ne.Timeout():
		return &Error{Op: op, Kind: KindTimeout, Err: err}
	}
	return &Error{Op: op, Kind: KindNetwork, Err: err}
}

// refusal is why a request was refused. OpenRouter answers 403 to a key that
// has met its own limit, to an account that may not use the model, and to
// words that a filter stopped; 404 when no host is left that the account
// allows. What it writes is only looked at: it can echo the key.
func refusal(op string, slot Slot, code int, body []byte) *Error {
	e := &Error{Op: op, Kind: statusKind(code), Status: code}
	if code != 403 && code != 404 {
		return e
	}
	var said struct {
		Error struct {
			Metadata struct {
				Limit   string          `json:"limit_source"`
				Type    string          `json:"error_type"`
				Flagged json.RawMessage `json:"flagged_input"`
			} `json:"metadata"`
		} `json:"error"`
	}
	_ = json.Unmarshal(body, &said)
	switch m := said.Error.Metadata; {
	case m.Limit != "":
		e.Kind = KindMoney
	case m.Type == "content_policy_violation" || m.Type == "refusal" || m.Flagged != nil:
		e.Kind = KindRequest
	default:
		e.Kind, e.Model = KindModel, slot.ID
	}
	return e
}

func statusKind(code int) Kind {
	switch {
	case code == 401 || code == 403:
		return KindAuth
	case code == 402:
		return KindMoney
	case code == 408:
		return KindTimeout
	case code == 429:
		return KindRate
	case code >= 500:
		return KindServer
	}
	return KindRequest
}
