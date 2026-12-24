// Package companion decides when 小可 looks at a game and when she speaks up
// by herself. The first step is free and stays on this computer: has the
// picture changed, and has it come to rest? Only then is the judging model
// asked, and only if the player's level allows that.
//
// It does not take the pictures and does not speak: internal/talk does.
//
// Begin with watch.go and gate.go.
//   - watch.go: is this picture new?
//   - sketch.go: how two pictures are compared
//   - places.go: has the player been here before?
//   - before.go: the picture from a few seconds ago
//   - facts.go: what is counted, and in what words she hears it
//   - judge.go, hint.go: the questions to the judging model
//   - gate.go: the levels, and whether she speaks
package companion
