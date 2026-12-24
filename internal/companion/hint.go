// Whether an answer of hers left the way untold.

package companion

import (
	"context"
	"errors"

	"xiaoke/internal/provider"
)

var hinted = map[string]provider.Question{"hint": {Type: "noul",
	Instructions: "The player wants to get on in the game, and the friend's answer does not fully say what to do: it is a hint, a part of the way, or a question back.",
	Criteria: map[string]string{
		"true":  "The player asked how to go on, or said that something does not work, went wrong again or has them stuck, and could still be stuck after this answer.",
		"false": "The player asked for something else, such as what a thing is, where it is or how many there are, or only shared a feeling, a success or something nice; or the answer says outright what to do; or the friend says they cannot tell.",
	}}}

// Hinted says whether her answer about the game left the way untold, so that
// the player may be offered the whole of it. It sees no picture.
func Hinted(ctx context.Context, c *provider.Client, said, answer string) (bool, error) {
	d, err := c.Decide(ctx, []provider.Part{
		{Text: "Someone plays a computer game. A friend watches the game window and answers. Both speak Chinese."},
		{Text: "The player says: " + said},
		{Text: "The friend answers: " + answer},
	}, hinted)
	if err != nil {
		return false, err
	}
	a, ok := d.Answers["hint"]
	if !ok {
		return false, errors.New("no answer whether it was a hint")
	}
	return a.Yes, nil
}
