package wire

// What the page asks for with plain requests; the paths are in
// internal/server/server.go. Whatever goes wrong is answered with a Problem.

// Settings answers GET /api/settings: all that the page needs to begin.
type Settings struct {
	State  KeyState `json:"state"`
	Store  string   `json:"store"` // where the key is kept: keychain, file or session
	SignIn SignIn   `json:"signIn"`
	Busy   bool     `json:"busy"` // she is open in another window
	Prefs  Prefs    `json:"prefs"`
	Models Models   `json:"models"`
	Spent  Spent    `json:"spent"`
}

// Prefs is what the player has chosen. It holds no key and nothing that was
// said. PUT /api/prefs changes what it names, and answers with all of it.
type Prefs struct {
	Level      Chatty   `json:"level"`      // how much she says by herself
	Volume     int      `json:"volume"`     // 0 to 100
	Talk       Talking  `json:"talk"`       // hold or auto
	PlayTalk   Talking  `json:"playTalk"`   // the same during a game, or type; "" until asked
	Typing     bool     `json:"typing"`     // chose not to use the microphone
	HourCap    float64  `json:"hourCap"`    // dollars
	Met        bool     `json:"met"`        // the first hello is over
	Avatar     string   `json:"avatar"`     // the name of the player's own model, or ""
	Microphone string   `json:"microphone"` // by name; "": the computer's own
	Place      PlaceFor `json:"place"`      // around her
	ToldLearns bool     `json:"toldLearns"` // she has mentioned that she could learn new movements
}

// Models is which models she uses.
type Models struct {
	Voices []Voice         `json:"voices"` // those on offer
	Voice  string          `json:"voice"`  // the name of hers
	Slots  map[string]Slot `json:"slots"`  // the player's own services: chat, hear, voice, judge
	Wrong  string          `json:"wrong"`  // what is wrong with the file of models, or ""
	Learns bool            `json:"learns"` // she may learn new movements
}

// Voice is one that she could have.
type Voice struct {
	Name  string `json:"name"`
	Label string `json:"label"`
}

// Slot is a service of the player's own in place of ours.
type Slot struct {
	Own     bool   `json:"own"`
	Address string `json:"address"`
	Model   string `json:"model"`
	Speaker string `json:"speaker,omitempty"` // for a voice
}

// Spent is what she has cost, in dollars.
type Spent struct {
	Hour   float64 `json:"hour"`
	Today  float64 `json:"today"`
	Unsure bool    `json:"unsure"` // a request never told its price: this is the most it can be
}

// Files answers /api/files: how far the files are that she needs.
type Files struct {
	State     Fetching `json:"state"`
	Done      int64    `json:"done"` // bytes
	Total     int64    `json:"total"`
	Ear       bool     `json:"ear"`                 // what she hears with is there
	EarUnable bool     `json:"earUnable,omitempty"` // but does not run on this computer
	Avatar    bool     `json:"avatar"`              // her figure is there
	Problem   Trouble  `json:"problem,omitempty"`   // if State is Failed
}

// KeyLeft answers GET /api/key: what the key may still spend, in dollars, or
// null if it has no limit or nobody can say.
type KeyLeft struct {
	Left *float64 `json:"left"`
}

// NewKey is the body of PUT /api/key.
type NewKey struct {
	Key string `json:"key"`
}

// KeyKept answers PUT and DELETE /api/key.
type KeyKept struct {
	Store string `json:"store"` // where the key is now, as in Settings; "" for none
}

// SignInAt answers POST /api/signin.
type SignInAt struct {
	URL string `json:"url"` // for a tab of its own
}

// NewSlot is what PUT /api/slots wants for each of the Slots, by its name.
type NewSlot struct {
	Own     bool   `json:"own"`
	Address string `json:"address"`
	Model   string `json:"model"`
	Speaker string `json:"speaker,omitempty"`
	Key     string `json:"key"` // "": the one that is kept stays
}

// SlotsTaken answers it when each of the services has answered.
type SlotsTaken struct {
	Forgets bool `json:"forgets"` // a key could not be kept for the next start
}

// NotTaken answers it, with the code 422, when nothing was changed.
type NotTaken struct {
	Role string      `json:"role"` // the name of the slot that did not work, or ""
	Why  SlotProblem `json:"why"`
}

// Problem is what went wrong, in words for the player.
type Problem struct {
	Error string `json:"error"`
}
