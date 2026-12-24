// Package tool is the agreement between her mind and whatever she can use
// that gives something back: her eyes, the computer, and what comes later.
// The reasons are in docs/her-mind.md.
//
// Her voice and her body are not tools. She writes them straight into her
// answer, so they cost no second request.
//
// This package only has the types and the check that a tool keeps to the
// limits. The tools are made in internal/world, and run in internal/mind.
package tool

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"unicode/utf8"
)

// Tool is one thing she can use.
type Tool struct {
	Name string
	// About is what the model reads with every answer. Say what it is for
	// and what comes back; leave everything else to More.
	About  string
	Params json.RawMessage // JSON Schema of an object
	// More holds the details by topic. The model reads one by asking for it.
	More map[string]string
	// Sees: what comes back needs the model that sees well.
	Sees bool
	// Window: of use only while the player shares a window. It is not offered
	// without one, so that "turn round" is not taken for the game.
	Window bool
	// Camera: with Window, it is also of use while the player's camera is on.
	Camera bool
	// Run ends within half a second once ctx is done. It never guesses what
	// the player meant: the model has decided that.
	Run func(ctx context.Context, args json.RawMessage) Result
}

// Result is what the model learns. It is true, and it is short.
type Result struct {
	// Text says what was done, what was not, and why. A limit of the
	// program's is named as such, so that she can tell the player.
	Text     string
	Pictures []Picture
	// Ignored are the words in the arguments that meant nothing here. The
	// rest was done all the same.
	Ignored []string
	// Enough: there is nothing to tell. If she has already spoken in this
	// turn, the model is not asked again only to say that it is done.
	Enough bool
	// Over: the player refused, took the mouse or said stop. She may still
	// speak, but uses no further tool in this turn.
	Over bool
}

// Picture is something to look at. It leaves the conversation with the turn.
type Picture struct {
	What string // "此刻的窗口", for the model
	JPEG []byte
	Fine bool // look closely
}

// Event is something that happened without being asked for just now: what she
// was waiting for has come, a long task has ended, her hand did not get there.
type Event struct {
	From     string // the tool's name, or "body"
	Text     string
	Pictures []Picture
	// Wake: worth an answer now. Otherwise she reads it with the next one.
	Wake bool
	// Window: it has to do with the shared window, and she may look there.
	Window bool
}

// What the model reads with every answer is paid for with every answer.
const (
	MostAbout  = 160  // characters for one tool
	MostParams = 900  // bytes for one tool
	MostAll    = 3000 // bytes for all tools together
)

var name = regexp.MustCompile(`^[a-z][a-z_]{1,23}$`)

// Check holds the tools to the agreement.
func Check(tools []Tool) error {
	seen, all := map[string]bool{}, 0
	for _, t := range tools {
		var schema struct {
			Type string `json:"type"`
		}
		switch {
		case !name.MatchString(t.Name) || seen[t.Name]:
			return fmt.Errorf("tool %q: bad or repeated name", t.Name)
		case t.About == "" || utf8.RuneCountInString(t.About) > MostAbout:
			return fmt.Errorf("tool %s: About needs 1 to %d characters", t.Name, MostAbout)
		case len(t.Params) > MostParams || json.Unmarshal(t.Params, &schema) != nil || schema.Type != "object":
			return fmt.Errorf("tool %s: Params must be an object schema of at most %d bytes", t.Name, MostParams)
		case t.Run == nil:
			return fmt.Errorf("tool %s: nothing to run", t.Name)
		}
		seen[t.Name] = true
		all += len(t.Name) + len(t.About) + len(t.Params)
	}
	if all > MostAll {
		return errors.New("the tools together are too long to read with every answer")
	}
	return nil
}
