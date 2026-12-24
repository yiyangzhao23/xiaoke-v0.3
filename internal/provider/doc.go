// Package provider talks to paid model services that speak the OpenAI form,
// one place for a model at a time: talking, beside a game, seeing, attention,
// movements, hearing, her voice. Each has its own address, model and key.
// Which service that is never matters here, and no place ever switches to
// another by itself. What is asked, and what is done with an answer, is
// decided elsewhere: internal/mind, internal/world, internal/companion and
// internal/compose. The books of what was spent are in internal/spend.
//
// Begin with client.go, then converse.go.
//
// Which model has which place:
//   - models.json: our models and places; its notes help to choose
//   - config.go: reads it, joins the player's own lines, makes a Client
//   - places.go, model.go, limits.go: what a place needs, what an entry says
//   - address.go: which addresses are allowed
//
// What can be asked:
//   - converse.go, stream.go: an answer with words and tool calls
//   - decide.go: yes-or-no questions
//   - hear.go: speech into text
//   - speak.go, sound.go: text into speech, and its sample rate
//   - key.go: whether a key is good
//   - try.go: the least request that shows that a place works
//   - folder.go: answers from files, in place of a service
//   - part.go: a text, a sound or a picture in a request
//
// How it is sent and paid:
//   - send.go: one request, with its deadlines and a second try
//   - errors.go: the kinds of failure
//   - price.go: what it cost, also when it was broken off
//   - meter.go: who allows a request before it is sent
//   - request.go: the record of one request
package provider
