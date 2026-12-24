// The places that a model can have, and what it must be able to do in each.

package provider

// Place is a job that one model has.
type Place string

const (
	Talk      Place = "talk"      // answers first while no window is shared
	Play      Place = "play"      // answers first beside a game
	See       Place = "see"       // answers with the window before it, uses the mouse, draws
	Attention Place = "attention" // yes-or-no questions about words and pictures
	Compose   Place = "compose"   // writes movements, in the background; "" for nobody
	Hear      Place = "hear"
	Voice     Place = "voice"
)

// needs is what a model has to be able to do in each place.
var needs = map[Place][]string{
	Talk: {"tools"}, Play: {"tools"}, See: {"tools", "pictures"}, Attention: {"questions", "pictures"},
	Compose: {"writing"},
	Hear:    {"hearing"}, Voice: {"speaking"},
}
