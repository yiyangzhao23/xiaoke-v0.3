// Finding the window behind the picture that the browser shares.

package act

import (
	"context"
	"errors"
	"math"
	"regexp"
	"strconv"

	"xiaoke/internal/companion"
)

// ErrNotFound: no window on the screen is surely the one the player shares.
var ErrNotFound = errors.New("the shared window was not found")

const (
	alike   = 0.25 // a moving game differs this much between two looks
	clearly = 0.15 // and any other window by this much more
	most    = 12   // windows looked at
)

var number = regexp.MustCompile(`^window:(\d+):`)

// Find finds the window behind the browser's shared picture. The browser
// names it by the system's own number where it can; the picture has to agree
// either way. Only windows of the same shape are looked at, and nothing is kept.
func Find(ctx context.Context, h Hands, label string, shared []byte) (Window, Shot, error) {
	all, err := h.Windows(ctx)
	if err != nil {
		return Window{}, Shot{}, err
	}
	w, ht, err := companion.Size(shared)
	if err != nil {
		return Window{}, Shot{}, err
	}
	shape := float64(w) / float64(ht)
	id := 0
	if m := number.FindStringSubmatch(label); m != nil {
		id, _ = strconv.Atoi(m[1])
	}
	var could []Window
	for _, o := range all {
		if !o.Seen || o.W < 100 || o.H < 100 {
			continue
		}
		if o.ID == id {
			could = []Window{o}
			break
		}
		if math.Abs(o.W/o.H/shape-1) < 0.05 {
			could = append(could, o)
		}
	}
	if len(could) > most {
		could = could[:most]
	}
	var best Window
	var shot Shot
	least, second := 1.0, 1.0
	for _, o := range could {
		s, err := h.Look(ctx, o)
		if errors.Is(err, ErrBlocked) || ctx.Err() != nil {
			return Window{}, Shot{}, err
		}
		if err != nil {
			continue
		}
		switch d := companion.Apart(shared, s.JPEG); {
		case d < least:
			second, least, best, shot = least, d, o, s
		case d < second:
			second = d
		}
	}
	if shot.JPEG == nil || least > alike || second-least < clearly {
		return Window{}, Shot{}, ErrNotFound
	}
	return best, shot, nil
}
