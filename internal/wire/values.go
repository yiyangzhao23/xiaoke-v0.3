package wire

// What some of the texts can be. Values lists them for the page's types.

// Doing is what she is doing in a turn.
type Doing string

// She waits, hears, thinks or speaks.
const (
	Idle      Doing = "idle"
	Listening Doing = "listening"
	Thinking  Doing = "thinking"
	Speaking  Doing = "speaking"
)

// Values are all there are.
func (Doing) Values() []string { return texts(Idle, Listening, Thinking, Speaking) }

// Source is where a picture comes from.
type Source string

// The shared window, and the player's camera.
const (
	Window     Source = "window"
	CameraShot Source = "camera"
)

// Values are all there are.
func (Source) Values() []string { return texts(Window, CameraShot) }

// Acting is how far she is with something that she does with the mouse.
type Acting string

// In this order, if nothing goes wrong.
const (
	Permit  Acting = "permit"  // the system will ask, and the player reads first why
	Confirm Acting = "confirm" // the player is asked whether she may
	Soon    Acting = "soon"    // she begins in a moment
	Resting Acting = "wait"    // she waits until the player's hand is off the mouse
	Moving  Acting = "step"    // she is at it: Step and Say tell where
	Blocked Acting = "blocked" // the system does not let her
	Off     Acting = "off"     // it is over, or was never begun
)

// Values are all there are.
func (Acting) Values() []string { return texts(Permit, Confirm, Soon, Resting, Moving, Blocked, Off) }

// Failure is why something could not be done.
type Failure string

// Those of a service (internal/provider), and our own.
const (
	NoKey    Failure = "noKey"
	Auth     Failure = "auth"      // the key is wrong, or was taken back
	Money    Failure = "money"     // nothing left on the account, or the key's own limit
	NoModel  Failure = "model"     // the account may not use this model
	Rate     Failure = "rateLimit" // too often
	Broken   Failure = "server"    // the service is broken
	BadAsk   Failure = "request"   // the service does not take this request
	Timeout  Failure = "timeout"
	Network  Failure = "network"
	BadReply Failure = "response" // it makes no sense, or was cut off
	Budget   Failure = "budget"   // the player's own limit
	Canceled Failure = "canceled"
	EarWait  Failure = "earWait" // what she hears with is still being fetched
	EarNone  Failure = "earNone" // it cannot run on this computer
	Other    Failure = "error"
)

// Values are all there are.
func (Failure) Values() []string {
	return texts(NoKey, Auth, Money, NoModel, Rate, Broken, BadAsk, Timeout, Network, BadReply, Budget, Canceled, EarWait, EarNone, Other)
}

// SlotProblem is why a service of the player's own was not taken: a Failure when
// it was asked, or one of these.
type SlotProblem string

// Both come from this side.
const (
	NoAddress SlotProblem = "address" // the form is not filled in, or this is no address
	NotSaved  SlotProblem = "unsaved" // it works, and could not be written down
)

// Values are all there are.
func (SlotProblem) Values() []string {
	return append(texts(NoAddress, NotSaved), Failure("").Values()...)
}

// KeyState is whether there is a key.
type KeyState string

// Unknown: the place where it is kept could not be read.
const (
	Present KeyState = "present"
	Absent  KeyState = "absent"
	Unknown KeyState = "unknown"
)

// Values are all there are.
func (KeyState) Values() []string { return texts(Present, Absent, Unknown) }

// SignIn is how the last sign-in went.
type SignIn string

// From none at all to why it did not work.
const (
	NoSignIn    SignIn = ""
	Waiting     SignIn = "waiting"
	In          SignIn = "in"
	Declined    SignIn = "declined"
	Stale       SignIn = "stale" // it took too long, or the program was started again
	Unreachable SignIn = "unreachable"
	Unsaved     SignIn = "unsaved" // there is a key, and it could not be kept
)

// Values are all there are.
func (SignIn) Values() []string {
	return texts(NoSignIn, Waiting, In, Declined, Stale, Unreachable, Unsaved)
}

// Chatty is how much she says by herself.
type Chatty string

// What each means is in internal/companion/gate.go, and what the player is told
// about it in page/src/texts/sees.ts.
const (
	Quiet  Chatty = "quiet"
	Normal Chatty = "normal"
	Much   Chatty = "chatty"
)

// Values are all there are.
func (Chatty) Values() []string { return texts(Quiet, Normal, Much) }

// Talking is how the player speaks to her.
type Talking string

// Unasked stands for a player who was not asked yet.
const (
	Unasked Talking = ""
	Hold    Talking = "hold" // while a button is held
	Auto    Talking = "auto" // she hears by herself when somebody speaks
	Type    Talking = "type"
)

// Values are all there are.
func (Talking) Values() []string { return texts(Unasked, Hold, Auto, Type) }

// PlaceFor is what is around her: page/src/place/rooms has a file for each.
type PlaceFor string

// The first is what she begins with.
const (
	Stage PlaceFor = "stage"
	Home  PlaceFor = "room"
)

// Values are all there are.
func (PlaceFor) Values() []string { return texts(Stage, Home) }

// Fetching is how far the files are.
type Fetching string

// Pausing: nobody has begun.
const (
	Pausing Fetching = ""
	Working Fetching = "working"
	Ready   Fetching = "done"
	Failed  Fetching = "failed"
)

// Values are all there are.
func (Fetching) Values() []string { return texts(Pausing, Working, Ready, Failed) }

// Trouble is why a file could not be fetched.
type Trouble string

// What the player can do about it is different for each.
const (
	NoNetwork Trouble = "network"
	Damaged   Trouble = "damaged" // what came is not what it should be
	DiskFull  Trouble = "full"
	Disk      Trouble = "disk" // it could not be written
)

// Values are all there are.
func (Trouble) Values() []string { return texts(NoNetwork, Damaged, DiskFull, Disk) }

// Basis is how the cost of a request is known.
type Basis string

// The surest first.
const (
	Told    Basis = "told"    // the service said it
	Counted Basis = "counted" // by the characters: the service does not say it
	AtMost  Basis = "most"    // it never said it: what it can have cost at most
)

// Values are all there are.
func (Basis) Values() []string { return texts(Told, Counted, AtMost) }

func texts[T ~string](all ...T) []string {
	out := make([]string, len(all))
	for i, v := range all {
		out[i] = string(v)
	}
	return out
}
