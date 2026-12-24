// What the four tools need from the rest of the program, and the list of them.

package world

import (
	"context"
	"sync"
	"time"

	"xiaoke/internal/act"
	"xiaoke/internal/tool"
	"xiaoke/internal/world/frame"
)

// Part is a piece of the window, 0 to 1 from its top left.
type Part = frame.Part

// Shared is what the player shows her.
type Shared struct {
	On, Black bool
	Label     string // the browser's name for the window
	Camera    bool   // the player's camera is on
}

// Card is what the player reads before saying yes.
type Card struct {
	Task  string
	How   string   // what comes first
	Texts []string // everything that would be typed, in full
	// Where the first move goes, if it goes anywhere.
	Aims    bool
	At      act.Point
	Picture []byte
}

// World joins the tools to the computer and to the page.
type World struct {
	Hands act.Reach
	Mouse act.Mouse
	// Picture is the shared window now, taken after this was called; part
	// nil is all of it.
	Picture func(ctx context.Context, part *Part) ([]byte, error)
	// Face is the same from the player's camera.
	Face   func(ctx context.Context, part *Part) ([]byte, error)
	Shared func() Shared
	// Earlier is the picture from about that long ago, and how old it is.
	Earlier func(ago time.Duration) ([]byte, time.Duration)
	Counted func() string // what the program counted, in words, or ""
	// Permit gets the system's leave to use the mouse. It may ask the player
	// and take minutes.
	Permit func(ctx context.Context) bool
	// Ask shows the card and says whether the player clicked yes to it.
	// Nothing else is a yes. It ends with ctx.
	Ask     func(ctx context.Context, c Card) bool
	Waiting func(on bool) // for the player's click
	Show    func(state string, step int, say string)
	// Judge is the third look at a target. Without it nothing is clicked.
	Judge func(ctx context.Context, t Target) (Verdict, error)
	// Browse opens a page in the player's browser. AskOpen shows the whole
	// address and says whether the player clicked yes to it.
	Browse  func(ctx context.Context, url string) error
	AskOpen func(ctx context.Context, url string) bool
	// For notice. Happened says whether the answer to each question about
	// a picture is yes. Event wakes her; Waits is what the page shows, with a
	// way to end each. It is also called from within EndWait and Unshared, so
	// it must not wait for the goroutine that calls those. Chatty: she may
	// look without being asked.
	Happened func(ctx context.Context, pic []byte, questions []string) ([]bool, error)
	Event    func(tool.Event)
	Waits    func([]Wait)
	Chatty   func() bool
	Trace    func(map[string]any)

	mu    sync.Mutex
	waits waits
	held  bool
	freed chan struct{}
	began chan struct{} // closed when the next hold begins, or nil
}

// Tools are all four.
func (w *World) Tools() []tool.Tool {
	var out []tool.Tool
	for _, t := range define() {
		switch t.Name {
		case "look":
			t.Run = w.look
		case "computer":
			t.Run = w.computer
		case "open":
			t.Run = w.open
		case "notice":
			t.Run = w.notice
		}
		out = append(out, t)
	}
	return out
}
