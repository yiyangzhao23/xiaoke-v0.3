// What the model writes to use a tool, and how it is read.
// The texts by which it learns to write that are in define.go. Every place is a
// string, so that any service can pass it on: places.go says what it can be.

package world

import (
	"bytes"
	"encoding/json"
	"errors"
	"slices"
)

// Look is what she writes to see.
type Look struct {
	Part string `json:"part"` // "" is the whole window
	Ago  int    `json:"ago"`  // seconds, at most mostAgo
	Of   string `json:"of"`   // window or camera; "": the window, or the camera without one
}

// Computer is what she writes to act.
type Computer struct {
	Task  string `json:"task"` // the sentence the player says yes to
	Moves []Move `json:"moves"`
}

// Move is one thing done with the mouse or the keyboard.
type Move struct {
	Do    string  `json:"do"`
	At    string  `json:"at"`
	To    string  `json:"to"` // where a drag ends; for scroll up, down, left, right
	On    *string `json:"on"` // the words there, "" if there are none
	Key   string  `json:"key"`
	Text  string  `json:"text"`
	Times int     `json:"times"`
	Ms    int     `json:"ms"`
	With  string  `json:"with"` // only shift
	// Moving: the target does not keep still; click where it passes.
	Moving bool `json:"moving"`
}

// Notice is what she writes to be woken later.
type Notice struct {
	For     string  `json:"for"` // "" waits for the time only
	Minutes float64 `json:"minutes"`
	Again   bool    `json:"again"`
	Off     bool    `json:"off"`
}

// Open is what she writes to open a page.
type Open struct {
	URL string `json:"url"`
}

// Does are the moves there are.
var Does = []string{"click", "double", "right", "hover", "drag", "scroll", "press", "type", "wait"}

// read takes what it can and names the words it does not know.
func read(args json.RawMessage, into any) (ignored []string) {
	if len(bytes.TrimSpace(args)) == 0 {
		return nil
	}
	if err := json.Unmarshal(args, into); err != nil {
		var wrong *json.UnmarshalTypeError
		if !errors.As(err, &wrong) { // a field of the wrong kind leaves the others
			return []string{cut(string(args), 40)}
		}
		ignored = append(ignored, wrong.Field)
	}
	var m map[string]json.RawMessage
	_ = json.Unmarshal(args, &m)
	known, _ := json.Marshal(into)
	var k map[string]json.RawMessage
	_ = json.Unmarshal(known, &k)
	for name := range m {
		if _, ok := k[name]; !ok {
			ignored = append(ignored, name)
		}
	}
	slices.Sort(ignored)
	return ignored
}

// cut keeps the first n characters.
func cut(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n]) + "…"
	}
	return s
}
