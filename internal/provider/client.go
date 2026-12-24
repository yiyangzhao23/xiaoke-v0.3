// The client: one slot for each place, and what all of them share.
// How a request is sent is in send.go.

package provider

import (
	"context"
	"net/http"
	"time"
)

// Slot is a place with the model that has it, ready for requests.
type Slot struct {
	Model
	Place Place
	Base  string                 // the service's address, without a final slash
	Key   func() (string, error) // asked per request, so a cleared key stops the next
	Open  bool                   // the service asks for no key
	Once  bool                   // a failed request is not tried again
}

// Client asks the models that have the places. It may be used from anywhere, as
// long as nobody changes it.
type Client struct {
	Talk, Play, See, Attention, Hear, Voice, Compose Slot

	// The rest is the same whichever models she has.
	Base string // where Account is; "" is OpenRouter
	// Ear hears on this computer, when the model for that is Here. When it
	// fails the sound goes nowhere else.
	Ear              func(ctx context.Context, wav []byte) (string, error)
	HTTP             *http.Client
	Meter            Meter
	Purpose          string
	Tokens           func(in, out int) // told what each answer took, when set
	Told             func(Request)     // told of each paid request, when set
	FirstByte, Total time.Duration     // zero: 10 s and 60 s
}

func (c *Client) account() string {
	if c.Base == "" {
		return OpenRouter
	}
	return c.Base
}

func (c *Client) http() *http.Client {
	if c.HTTP == nil {
		return http.DefaultClient
	}
	return c.HTTP
}

func or(d, normal time.Duration) time.Duration {
	if d == 0 {
		return normal
	}
	return d
}
