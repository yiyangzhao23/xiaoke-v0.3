package wire

import (
	"encoding/json"
	"time"
)

// ToPage is one of each message that the page may be told.
var ToPage = []Message{
	State{}, Transcript{}, Clause{}, Play{}, Length{}, Mute{}, Aside{}, Again{}, Body{}, Wordless{}, Hint{}, Error{}, Done{},
	Speech{}, Look{}, Sight{}, Urge{}, Near{}, Capped{}, Refused{},
	Act{}, Held{}, Waits{}, Browse{},
	Mirror{}, Practise{}, Tries{}, Book{}, Panel{}, Recording{},
}

// ---- a turn: the player says something, and she answers -----------------------

// State is what she is doing.
type State struct {
	State Doing `json:"state"`
}

// Transcript is what the player was heard to say.
type Transcript struct {
	Turn  int    `json:"turn"`
	Text  string `json:"text"`
	Whole bool   `json:"whole"` // together with what was said before a pause
}

// Clause is a piece of her answer in words. Its sound comes apart from it.
type Clause struct {
	Turn   int    `json:"turn"`
	Clause int    `json:"clause"`
	Text   string `json:"text"`
}

// Play: it is the turn of this clause. Samples is how long it is, or Live while
// that is not known: then what arrives is played until Length.
type Play struct {
	Turn    int `json:"turn"`
	Clause  int `json:"clause"`
	Samples int `json:"samples"`
}

// Live stands in Play for a length that is not known yet.
const Live = -1

// Length is how long a clause is that is being played already.
type Length struct {
	Turn    int `json:"turn"`
	Clause  int `json:"clause"`
	Samples int `json:"samples"`
}

// Mute: her voice does not come. The rest of this answer is only read.
type Mute struct {
	Turn  int     `json:"turn"`
	Why   Failure `json:"kind"`
	Model string  `json:"model,omitempty"`
}

// Aside: before she answers she says that she is looking; its sound has come.
type Aside struct {
	Turn int `json:"turn"`
}

// Again: no answer came in time to this. The player may ask it once more.
type Again struct {
	Turn int    `json:"turn"`
	Text string `json:"text"`
}

// Body is a line for her body, to begin with that clause.
type Body struct {
	Turn   int    `json:"turn"`
	Clause int    `json:"clause"`
	Line   string `json:"line"`
	More   bool   `json:"more,omitempty"` // it is still being written: this is its beginning
}

// Wordless: no words will follow in this turn.
type Wordless struct {
	Turn int `json:"turn"`
}

// Hint: this would be the moment to say that she could look at the window.
type Hint struct {
	Turn int `json:"turn"`
}

// Error: this turn has failed.
type Error struct {
	Turn  int     `json:"turn"`
	Why   Failure `json:"kind"`
	Op    string  `json:"op"`              // what was being done
	Model string  `json:"model,omitempty"` // with which model
}

// Done ends a turn.
type Done struct {
	Turn    int    `json:"turn"`
	History string `json:"history"` // as much of her answer as was heard
	Cut     bool   `json:"cut"`
	Reason  string `json:"reason"` // "" when she has said it all
}

// ---- what she hears and sees ---------------------------------------------------

// Speech: somebody has begun or has stopped to speak; or she cannot tell here.
type Speech struct {
	On     bool `json:"on"`
	Unable bool `json:"unable,omitempty"`
}

// Look asks for a picture, which comes back under this number.
type Look struct {
	ID    int    `json:"id"`
	Of    Source `json:"of"`
	Small bool   `json:"small"`
	Part  []int  `json:"part,omitempty"` // left, top, right, bottom, in thousandths
}

// Sight: her first look at the shared window is over; it may have been black.
type Sight struct {
	Black bool `json:"black"`
}

// Urge: she would like to say something by herself.
type Urge struct {
	Line bool `json:"line"` // one of the lines that she always says
}

// Near: this hour's limit is nearly used up.
type Near struct{}

// Capped: it is used up.
type Capped struct{}

// Refused: the account may not use this model.
type Refused struct {
	Model string `json:"model"`
}

// ---- what she does on the computer ---------------------------------------------

// Act is how far she is with something that she does with the mouse. The rest
// is there only for Confirm, except Step and Say.
type Act struct {
	State   Acting   `json:"state"`
	Step    int      `json:"step,omitempty"`
	Say     string   `json:"say,omitempty"` // what she is about to do, in words
	ID      int      `json:"id,omitempty"`
	Task    string   `json:"task,omitempty"`
	How     string   `json:"how,omitempty"`   // what comes first
	Texts   []string `json:"texts,omitempty"` // all that she would type
	Click   bool     `json:"click,omitempty"` // it begins with a click, at X, Y
	X       float64  `json:"x"`               // percent of the picture's width
	Y       float64  `json:"y"`               // and of its height
	Picture string   `json:"picture,omitempty"`
}

// Held: she stops before her next move, because the player is speaking.
type Held struct {
	On bool `json:"on"`
}

// Waits is everything that she waits for.
type Waits struct {
	Waits []Wait `json:"waits"`
}

// Wait is one of them. Without words it is only a time.
type Wait struct {
	ID    int       `json:"id"`
	For   string    `json:"for"`
	Until time.Time `json:"until"`
}

// Browse asks whether she may open an address; without one the question is gone.
type Browse struct {
	ID  int    `json:"id,omitempty"`
	URL string `json:"url,omitempty"`
}

// ---- her body, and what she learns ---------------------------------------------

// Mirror asks for a picture of her: as she is, or as she would be doing a line.
type Mirror struct {
	ID   int    `json:"id"`
	Line string `json:"line"`
}

// Practise has her body try a line, or a program that makes one, unseen.
type Practise struct {
	ID      int             `json:"id"`
	Line    json.RawMessage `json:"line,omitempty"`
	Program string          `json:"program,omitempty"`
}

// Tries lets her be seen trying a line, small, if she does nothing else.
type Tries struct {
	Line json.RawMessage `json:"line"`
}

// Book is every movement that she has learnt: its line, by its name.
type Book struct {
	Moves map[string]json.RawMessage `json:"moves"`
}

// Recording: this talk is being kept in words, in this file.
type Recording struct {
	Where string `json:"where"`
}

func (State) Kind() string      { return "state" }
func (Transcript) Kind() string { return "transcript" }
func (Clause) Kind() string     { return "clause" }
func (Play) Kind() string       { return "play" }
func (Length) Kind() string     { return "length" }
func (Mute) Kind() string       { return "mute" }
func (Aside) Kind() string      { return "aside" }
func (Again) Kind() string      { return "again" }
func (Body) Kind() string       { return "body" }
func (Wordless) Kind() string   { return "wordless" }
func (Hint) Kind() string       { return "hint" }
func (Error) Kind() string      { return "error" }
func (Done) Kind() string       { return "done" }
func (Speech) Kind() string     { return "speech" }
func (Look) Kind() string       { return "look" }
func (Sight) Kind() string      { return "sight" }
func (Urge) Kind() string       { return "urge" }
func (Near) Kind() string       { return "near" }
func (Capped) Kind() string     { return "capped" }
func (Refused) Kind() string    { return "refused" }
func (Act) Kind() string        { return "act" }
func (Held) Kind() string       { return "held" }
func (Waits) Kind() string      { return "waits" }
func (Browse) Kind() string     { return "browse" }
func (Mirror) Kind() string     { return "mirror" }
func (Practise) Kind() string   { return "practise" }
func (Tries) Kind() string      { return "tries" }
func (Book) Kind() string       { return "book" }
func (Recording) Kind() string  { return "recording" }
