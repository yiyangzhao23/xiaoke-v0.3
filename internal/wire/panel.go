package wire

// Panel is what the developer's panel is told: what is new since the last time,
// and the books that the limits go by.
type Panel struct {
	Last   int     `json:"last"` // the number of the newest event
	Events []Event `json:"events"`
	Books  Spent   `json:"books"`
}

// Kind is its name on the wire.
func (Panel) Kind() string { return "panel" }

// Event is one thing that happened. One of the three is there. None of them
// holds a key, a picture, a sound or anything that was said.
type Event struct {
	N       int       `json:"n"`
	At      int64     `json:"at"` // milliseconds since 1970
	Request *Request  `json:"request,omitempty"`
	Step    *Step     `json:"step,omitempty"`
	Log     *LogEntry `json:"log,omitempty"`
}

// Request is one paid request to a service.
type Request struct {
	Request int     `json:"request"` // its number
	Place   string  `json:"place"`   // what it was for: talk, see, voice, …
	Model   string  `json:"model"`
	Began   int64   `json:"began"` // milliseconds since 1970
	Took    int64   `json:"took"`  // milliseconds
	In      int     `json:"in"`    // tokens
	Cached  int     `json:"cached"`
	Out     int     `json:"out"`
	Cost    float64 `json:"cost"`  // dollars
	Basis   Basis   `json:"basis"` // how that is known
	Failed  string  `json:"failed"`
}

// Step is one step of her thinking.
type Step struct {
	Step    string  `json:"step"`
	Thought int     `json:"thought"`
	Who     string  `json:"who"`
	Model   string  `json:"model"`
	Took    int64   `json:"took"`              // milliseconds
	Why     string  `json:"why,omitempty"`     // for the choice of a model
	About   string  `json:"about,omitempty"`   // for a question to the judge: which one,
	P       float64 `json:"p,omitempty"`       // how sure it was,
	Yes     bool    `json:"yes,omitempty"`     // and what came of it
	Request int     `json:"request,omitempty"` // the Request it came from
	Host    string  `json:"host,omitempty"`
	Failed  string  `json:"failed,omitempty"`
}

// LogEntry is a line of the program's log.
type LogEntry struct {
	Text string `json:"text"`
}
