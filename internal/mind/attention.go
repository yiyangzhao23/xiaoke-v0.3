// The questions about words, and asking the judging model.
// Questions about pictures are in internal/world and internal/companion.

package mind

import (
	"context"
	"errors"

	"xiaoke/internal/provider"
)

// Matter is something attention can tell from words alone.
type Matter = string

const (
	Needs Matter = "needs" // the game window, to answer well
	Care  Matter = "care"  // a drawing, a riddle: more than the quick mind can do
	// Named is a movement that the player calls by its name; whether she knows it
	// is looked up. Displeased is one she has just done and is to do better.
	Named      Matter = "named"
	Displeased Matter = "displeased"
	Promised   Matter = "promised" // her words say that she acts or looks
	Changes    Matter = "changes"  // the player withdraws or changes a request
	Halts      Matter = "halts"    // the player wants her hands to stop, or to do something else
)

// Attention asks yes-or-no questions about words. Matters asked about together
// are one request, and all of them are answered, or it is an error. known is what
// else they are to be judged by, or nothing.
type Attention func(ctx context.Context, known, words string, about ...Matter) (provider.Decision, error)

const scene = "Someone plays a computer game. A friend sits beside them, talks with them, can look at the game window, and can also use the mouse and keyboard for them. They speak Chinese; speech recognition may have dropped punctuation."

var questions = map[Matter]struct {
	before string
	ask    provider.Question
}{
	// It finds nearly all requests, and takes no gesture or drawing for one.
	Needs: {"The player says to the friend: ", provider.Question{Type: "noul",
		Instructions: "To answer these words well, does the friend have to look at the game window now, or use the mouse or keyboard in it?",
		Criteria: map[string]string{
			"true":  "An order or request to do something in the game, also a short one without a subject. A question or complaint about what is on the screen, where something is, what is written there, what to choose, or why something does not work.",
			"false": "Everyday chat, a greeting, thanks, feelings, a joke, a remark in passing, or a report of what the player has just done or will do, which a friend can answer without looking. A request for something the friend does with their own body or on their own sheet of paper: a gesture, a pose, a drawing, holding up a sign, putting the paper away.",
		}}},
	Care: {"The player says to the friend: ", provider.Question{Type: "noul",
		Instructions: "Does the player want something from the friend that has to be worked out or made with care?",
		Criteria: map[string]string{
			"true":  "The friend is to draw something, show with a drawing how something looks or is drawn, write a sign to hold up, or solve a riddle or a sum.",
			"false": "Everyday chat, a greeting, feelings, a simple question, a movement, pose or dance of the friend's own body, praise or a correction of what the friend has just done or understood, putting the paper away, or a request to do or look at something in the game.",
		}}},
	Named: {"The player says to the friend: ", provider.Question{Type: "noul",
		Instructions: "Does the player ask the friend to do, with the friend's own body, something that has a name of its own?",
		Criteria: map[string]string{
			"true":  "A dance, a trick, an exercise or a pose that people know by its name, such as a moonwalk, a handstand, a cartwheel or a yoga pose, or the pose of somebody or something that is named. Also when the player only asks whether the friend can do it, and when speech recognition has misheard the name.",
			"false": "An everyday movement in plain words: jumping, turning, walking, kneeling, sitting or lying down, waving, a hand on a part of the body. Just dancing, without saying what. A wish about what the friend has just done. A drawing, chat, a question about something else, or something to do in the game.",
		}}},
	Displeased: {"The player says to the friend: ", provider.Question{Type: "noul",
		Instructions: "Does the player want the movement that the friend has just done to be different?",
		Criteria: map[string]string{
			"true":  "The player says that it is not like that or does not look right, or corrects something in it: a hand higher, the other side, faster, bigger, more of the hips, the legs too.",
			"false": "Praise, laughter, thanks, wanting to see the same again, asking for another movement, a correction of something that was said or done in the game, or talk about something else.",
		}}},
	Promised: {"The friend has not touched the mouse or keyboard and has not looked at the window. What stands in braces is a gesture of the friend's own body, or a drawing on the friend's own sheet of paper. It changes nothing in the game. The friend says to the player: ", provider.Question{Type: "noul",
		Instructions: "Do the friend's words say that the friend is looking at the game, is doing something in it, is about to, or has just done so?",
		Criteria: map[string]string{
			"true":  "The friend says that they will do something in the game now, are doing it or have done it, reports it as finished (clicked, lit, opened, closed), or is taking a look at it.",
			"false": "The friend only talks, asks something, offers help for later, says that they cannot do it or did not do it, tells the player what to do, or speaks of their own body, their drawing or a gesture.",
		}}},
	Changes: {"The friend has asked for the player's consent to do something in the game and is waiting for a click on a button. The player now says: ", provider.Question{Type: "noul",
		Instructions: "Do the player's words take the request back, or ask for something different to be done instead?",
		Criteria: map[string]string{
			"true":  "The player does not want it any more, says stop or wait, corrects what is to be done, or asks for another thing to be done.",
			"false": "The player agrees, hurries the friend, asks what to click, or talks about something else.",
		}}},
	Halts: {"The friend is using the mouse in the player's game right now, as the player asked. The player now says: ", provider.Question{Type: "noul",
		Instructions: "Should the friend's hands stop because of these words?",
		Criteria: map[string]string{
			"true":  "The player says stop, wait or slowly, objects, warns, says that it is wrong or enough, wants to do it alone, corrects what is being done, or asks for something else to be done.",
			"false": "The player agrees, encourages, thanks, praises, hurries the friend on, comments on what happens, or talks about something else.",
		}}},
}

// NewAttention asks the judging model.
func NewAttention(c *provider.Client) Attention {
	return func(ctx context.Context, known, words string, about ...Matter) (provider.Decision, error) {
		ask := map[string]provider.Question{}
		for _, m := range about {
			ask[m] = questions[m].ask
		}
		// Matters that go together are told of the words in the same way.
		parts := []provider.Part{{Text: scene}}
		if known != "" {
			parts = append(parts, provider.Part{Text: known})
		}
		d, err := c.Decide(ctx, append(parts, provider.Part{Text: questions[about[0]].before + words}), ask)
		if err != nil {
			return d, err
		}
		for _, m := range about {
			if _, ok := d.Answers[m]; !ok {
				return d, errors.New("attention gave no answer")
			}
		}
		return d, nil
	}
}
