// Package talk is the conversation over the socket: the player says something,
// she thinks, speaks and moves, and may be interrupted at any time. Begin with
// messages.go, which has a line for everything that the page may say, or with
// conversation.go, which has the loop.
//
// Everything happens one after another in that loop. Whatever takes time runs
// beside it and posts what came of it (hub.go). So nothing here needs a lock,
// except what says so.
//
// The conversation itself, and who is asked in which order:
//
//	talk.go          what a conversation is made with
//	conversation.go  its parts, and the loop
//	messages.go      what the page says, and who takes it
//	turn.go          one turn of the page: how it begins, what it has
//	ending.go        how a turn ends: said, broken off, failed, too slow
//	report.go        what is written down of a turn
//	thoughts.go      her thinking, which may outlast the turn it began in
//	mind.go          what her mind is made with, and what it reports
//	answer.go        what she has thought becomes words and movements
//	speakup.go       she begins to speak by herself: who may, in which order
//
// The parts, each with its own state, which know no conversation:
//
//	hub.go           the loop and the page, which every part uses
//	hearing.go       what the player says in a turn, in pieces, as words
//	voice.go         her voice in a turn: what is cut, made, playing, heard
//	room.go          whether somebody speaks, while the microphone is open
//	pictures.go      pictures and tries that the page is asked for
//	window.go        the shared window, and the camera
//	remarks.go       what she would like to say about the window by herself
//	waiting.go       what waits until she may speak
//	asides.go        the few words before an answer that takes long
//	requests.go      requests that need the player's click
//	hold.go          her hands keep still while the player speaks
//	hands.go         what her tools for the computer get from here
//	learner.go       learning a movement while the talk goes on
//	mirror.go        looking at herself
//	panel.go         the developer's panel
//
// The folders: segment finds the pauses in speech, lines has what she says in
// words that are always the same, journal is what is written down.
package talk

import (
	"context"
	"time"

	"xiaoke/internal/act"
	"xiaoke/internal/book"
	"xiaoke/internal/companion"
	"xiaoke/internal/compose"
	"xiaoke/internal/mind"
	"xiaoke/internal/talk/journal"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/wire"
	"xiaoke/internal/world"
)

// Link is the way to the page.
type Link interface {
	Say(m wire.Message) error
	Binary(b []byte) error
}

// Inbound is one message from the page.
type Inbound struct {
	Msg wire.Message
	Raw []byte // sound or a picture, as in internal/wire/binary.go; then there is no Msg
}

// Minds are the models she thinks with.
type Minds struct {
	Quick, See mind.Model
	Playing    mind.Model // see mind.Parts
	Attention  mind.Attention
}

// Parts is what a conversation is made with. The server is given it once and
// every conversation takes it over.
type Parts struct {
	Providers lines.Providers
	Minds     Minds
	Open      func(ctx context.Context, url string) error
	Trace     journal.Trace
	// Record keeps the talk in words, if the player wants that. nil: it does not.
	Record *journal.Record
	// Watch is for the developer's panel. nil: there is none.
	Watch *journal.Panel
	// Book is what she has learnt. nil: nothing, and she learns nothing.
	Book *book.Book
	// Compose writes movements into the book, in the background. nil: nobody.
	Compose *compose.Composer
	// MayTell says whether she may still mention that she could learn new
	// movements, and from then on no longer. nil: she may not.
	MayTell func() bool
	// Hands and Mouse let her use the mouse and the keyboard in the shared
	// window, Target is the third look at what she is about to click.
	// Without Hands she only looks and talks.
	Hands  act.Reach
	Mouse  act.Mouse
	Target func(ctx context.Context, t world.Target) (world.Verdict, error)
	// Permit says whether the system lets her use the mouse and see the
	// screen, and with ask has the system put the question. nil: it does not ask.
	Permit func(ask bool) bool
	// Happened says of one picture which of the things she waits for are
	// there. Without it she can only wait for a time.
	Happened func(ctx context.Context, pic []byte, questions []string) ([]bool, error)
	// Hinted says whether an answer about the picture was only a hint.
	Hinted func(ctx context.Context, said, answer string) (bool, error)
	// Judge asks the judging model about a new picture. Without it she only
	// answers and never speaks up by herself.
	Judge func(ctx context.Context, before, action, now []byte, f companion.Facts) (companion.Verdict, error)
	// Speaking takes the next piece of sound in hands-free mode and says
	// whether somebody is speaking. Without it the page goes by loudness.
	Speaking func(rate int, pcm []byte) (bool, error)
	// Mirror lets her look at a picture of herself. Without it she knows how
	// she stands from her body alone.
	Mirror bool
	// Patience is how long a question about the picture may go without an
	// answer; 0 is the usual.
	Patience time.Duration
	Comma    int // first comma clause minimum in characters; 0 is the default
	// NoStream waits for a clause's whole synthesis before playing it.
	NoStream bool
}
