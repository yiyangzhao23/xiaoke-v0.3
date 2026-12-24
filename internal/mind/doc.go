// Package mind decides what 小可 says and does. The reasons are in
// docs/her-mind.md: the model decides; this package gives it the page, the
// conversation and the tools, lets every line take effect as it arrives, and
// stops at once when it is told to.
//
// Two models share one page and one conversation. The quick one talks; the
// seeing one takes over as soon as a picture or the computer is needed.
//
// It does not talk to a service (internal/provider), does not use the computer
// (internal/world) and does not move her body (body/): it hands on lines.
//
// Begin with mind.go, then turn.go and answer.go.
//
// From words to an answer:
//   - mind.go, model.go: what a mind is made of
//   - begin.go, turn.go: a turn begins, takes effect, is stopped
//   - early.go: attention listens while the player still speaks
//   - answer.go: what began the turn, and so how it goes on
//   - choose.go, gate.go: the quick mind or the seeing one
//   - who.go: which model that is now
//   - beside.go: talking while her hands work or a request waits
//   - loop.go, hands.go: asking the model, running its tools
//   - learn.go: a movement that somebody has to work out
//
// What is asked:
//   - attention.go, attend.go: the yes-or-no questions about words
//   - page.go, pages/: who she is, and all that the program tells her
//   - front.go, message.go: what a request holds
//   - more.go: details that she can look up
//
// What comes back and stays:
//   - lines.go: a stream sorted into speech and body
//   - entry.go, talk.go, fold.go: the conversation
//   - step.go: the notes for a person
package mind
