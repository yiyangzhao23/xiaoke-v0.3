package wire

import "encoding/json"

// fromPage has one of each message that the page may send, and how it is read.
var fromPage = map[string]func([]byte) (Message, error){
	Talk{}.Kind(): as[Talk], Endpoint{}.Kind(): as[Endpoint], Text{}.Kind(): as[Text], Remark{}.Kind(): as[Remark],
	Cursor{}.Kind(): as[Cursor], Audible{}.Kind(): as[Audible], Silent{}.Kind(): as[Silent], Began{}.Kind(): as[Began],
	Stop{}.Kind(): as[Stop], Say{}.Kind(): as[Say],
	Listen{}.Kind(): as[Listen], Microphone{}.Kind(): as[Microphone], Watch{}.Kind(): as[Watch], Camera{}.Kind(): as[Camera],
	Looked{}.Kind(): as[Looked],
	Level{}.Kind():  as[Level], Key{}.Kind(): as[Key], Forget{}.Kind(): as[Forget], WaitOff{}.Kind(): as[WaitOff],
	ActPermit{}.Kind(): as[ActPermit], ActYes{}.Kind(): as[ActYes], ActNo{}.Kind(): as[ActNo], ActStop{}.Kind(): as[ActStop],
	Pose{}.Kind(): as[Pose], Figure{}.Kind(): as[Figure], Room{}.Kind(): as[Room],
	Mirrored{}.Kind(): as[Mirrored], Practised{}.Kind(): as[Practised],
	Debug{}.Kind(): as[Debug], Mark{}.Kind(): as[Mark],
}

// ---- a turn ----------------------------------------------------------------------
// The page numbers the turns, one after another.

// Talk begins a turn that is spoken. Its sound follows: see binary.go.
type Talk struct {
	Turn int `json:"turn"`
	Rate int `json:"rate"` // samples a second
	// More: the player goes on after a pause. If she has not made a sound yet,
	// or has only just begun, this belongs to what was said before.
	More bool `json:"more,omitempty"`
}

// Endpoint: the player has said it.
type Endpoint struct {
	Turn int `json:"turn"`
}

// Text is a turn that is typed.
type Text struct {
	Turn int    `json:"turn"`
	Text string `json:"text"`
}

// Remark is a turn that she begins herself, after Urge.
type Remark struct {
	Turn int `json:"turn"`
}

// Cursor is how far a clause has been played.
type Cursor struct {
	Turn    int `json:"turn"`
	Clause  int `json:"clause"`
	Samples int `json:"samples"`
}

// Audible: her first sound of this turn is out.
type Audible struct {
	Turn int `json:"turn"`
}

// Silent: the page cannot play her voice, so the player reads her.
type Silent struct {
	Turn int `json:"turn"`
}

// Began: her body has begun a line.
type Began struct {
	Turn   int    `json:"turn"`
	Clause int    `json:"clause"`
	Line   string `json:"line"`
}

// Stop ends the turn at once.
type Stop struct {
	Turn int `json:"turn"`
}

// Say has her say one of the lines that she always says, by its name.
type Say struct {
	Name string `json:"name"`
}

// ---- what she may hear and see -----------------------------------------------------

// Listen: the sound of an open microphone comes, for her to hear when somebody
// speaks; 0 when it ends.
type Listen struct {
	Rate int `json:"rate"`
}

// Microphone is the one that was opened, or why none was.
type Microphone struct {
	Name string `json:"name,omitempty"`
	Why  string `json:"why"`
}

// Watch: the player shares a window, or no longer.
type Watch struct {
	Open  bool   `json:"open"`
	Label string `json:"label"`
}

// Camera: the player's camera is on, or no longer.
type Camera struct {
	Open bool `json:"open"`
	New  bool `json:"new"` // the player has just turned it on, so she says hello
}

// Looked: there is no picture for this Look.
type Looked struct {
	ID int `json:"id"`
}

// ---- what the player chooses --------------------------------------------------------

// Level is how much she says by herself.
type Level struct {
	Level string `json:"level"`
}

// Key: there is another key, which may do what the last one could not.
type Key struct{}

// Forget has her forget a movement.
type Forget struct {
	Name string `json:"name"`
}

// WaitOff ends one of the things that she waits for.
type WaitOff struct {
	ID int `json:"id"`
}

// ActPermit: the system may ask whether the program may use the mouse.
type ActPermit struct{}

// ActYes and ActNo answer Act and Browse.
type ActYes struct {
	ID int `json:"id"`
}

// ActNo is a no to whatever is asked.
type ActNo struct{}

// ActStop stops whatever she does with the mouse.
type ActStop struct{}

// ---- her body ------------------------------------------------------------------------

// Pose is the news of her body. Each may be missing.
type Pose struct {
	Now     string `json:"now,omitempty"`     // how she stands
	Cannot  string `json:"cannot,omitempty"`  // what her body did not understand or could not do
	Noticed string `json:"noticed,omitempty"` // what happened to her there
}

// Figure is what she looks like and has on her, in words.
type Figure struct {
	Text string `json:"text"`
}

// Room is the place that she is in, in words.
type Room struct {
	Text string `json:"text"`
}

// Mirrored answers Mirror; without a picture there is none.
type Mirrored struct {
	ID     int    `json:"id"`
	JPEG   []byte `json:"jpeg,omitempty"`
	Cannot string `json:"cannot,omitempty"`
}

// Practised answers Practise.
type Practised struct {
	ID   int   `json:"id"`
	Came Tried `json:"came"`
}

// Tried is what came of a line that was practised.
type Tried struct {
	Line    json.RawMessage `json:"line,omitempty"`    // what was practised: a program makes one
	Seconds float64         `json:"seconds,omitempty"` // how long it takes her
	Text    string          `json:"text,omitempty"`    // beat by beat, in words
	Failed  string          `json:"failed,omitempty"`  // why it could not be practised at all
}

// ---- the developer's panel --------------------------------------------------------------

// Debug opens or closes it. After is the newest event it has, or -1.
type Debug struct {
	Open  bool `json:"open"`
	After int  `json:"after"`
}

// Mark is the player's note on a turn, for a talk that is being recorded.
type Mark struct {
	Turn int    `json:"turn"`
	Text string `json:"text"`
}

func (Talk) Kind() string       { return "talk" }
func (Endpoint) Kind() string   { return "endpoint" }
func (Text) Kind() string       { return "text" }
func (Remark) Kind() string     { return "remark" }
func (Cursor) Kind() string     { return "cursor" }
func (Audible) Kind() string    { return "audible" }
func (Silent) Kind() string     { return "silent" }
func (Began) Kind() string      { return "began" }
func (Stop) Kind() string       { return "stop" }
func (Say) Kind() string        { return "say" }
func (Listen) Kind() string     { return "listen" }
func (Microphone) Kind() string { return "microphone" }
func (Watch) Kind() string      { return "watch" }
func (Camera) Kind() string     { return "camera" }
func (Looked) Kind() string     { return "looked" }
func (Level) Kind() string      { return "level" }
func (Key) Kind() string        { return "key" }
func (Forget) Kind() string     { return "forget" }
func (WaitOff) Kind() string    { return "wait-off" }
func (ActPermit) Kind() string  { return "act-permit" }
func (ActYes) Kind() string     { return "act-yes" }
func (ActNo) Kind() string      { return "act-no" }
func (ActStop) Kind() string    { return "act-stop" }
func (Pose) Kind() string       { return "pose" }
func (Figure) Kind() string     { return "figure" }
func (Room) Kind() string       { return "room" }
func (Mirrored) Kind() string   { return "mirrored" }
func (Practised) Kind() string  { return "practised" }
func (Debug) Kind() string      { return "debug" }
func (Mark) Kind() string       { return "mark" }
