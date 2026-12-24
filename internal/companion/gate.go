// When she speaks up by herself: what each level allows, and when it is worth
// asking. The page says the same to the player in page/src/texts/sees.ts.

package companion

import (
	"time"
)

// Level is how talkative she is.
type Level struct {
	// Offers: she offers help, with a fixed line, when the program's own
	// count says that the player keeps ending up at the same place.
	Offers bool
	// Remarks: she also makes remarks of her own. Only then does the judging
	// model see pictures without being asked. The rest is about these.
	Remarks bool
	Gap     time.Duration // between two things she says by herself
	// Fights: she may speak while the picture never comes to rest.
	Fights bool
}

// Levels are 安静, 刚好 and 话多. Her own remarks come too rarely or too late, and
// are sometimes wrong, so only 话多 has them. How sure the judging model has to
// be lies in its own entry in internal/provider/models.json.
var Levels = map[string]Level{
	"quiet":  {},
	"normal": {Offers: true},
	"chatty": {Offers: true, Remarks: true, Gap: 45 * time.Second, Fights: true},
}

const (
	// OfferGap is the least time between two offers of help.
	OfferGap = 5 * time.Minute
	// After any talk she waits this long before she offers.
	offerAfter = 90 * time.Second
	// Starting over is a cut back to a known place. Three also happens to
	// somebody who skips scenes on the way to a map. A puzzle has no cut:
	// there the same picture comes to rest again and again.
	overAgain = 4
	comesBack = 5
)

// Offer says whether to offer help now.
func (l Level) Offer(f Facts, sinceOffer, sinceSpoke time.Duration) bool {
	return l.Offers && !f.Fast && (f.Again >= overAgain || f.Back >= comesBack) &&
		sinceOffer >= OfferGap && sinceSpoke >= offerAfter
}

// May says whether asking is of any use now: nothing is asked, and nothing
// paid, when she would stay silent anyway.
func (l Level) May(f Facts, sinceSpoke time.Duration) bool {
	return l.Remarks && sinceSpoke >= l.Gap && (l.Fights || !f.Fast)
}

// Speaks is the decision itself, when May has allowed it. Why is "moment" or "stuck".
func (l Level) Speaks(v Verdict) (why string, ok bool) {
	if v.Apart.Yes || v.Busy.Yes {
		return "", false
	}
	if v.Moment.Yes && v.Moment.P >= v.Stuck.P {
		return "moment", true
	}
	if v.Stuck.Yes {
		return "stuck", true
	}
	return "", false
}
