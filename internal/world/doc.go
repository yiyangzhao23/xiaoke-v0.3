// Package world is what 小可 can see and do on the player's computer: the four
// tools look, computer, notice and open for her mind. docs/her-mind.md has the
// reasons, docs/what-she-sees-and-does.md the examples.
//
// It decides only what is allowed and what is true: the model decides what she
// wants. How the mouse and the keys are reached is in internal/act; how the
// page asks the player is in internal/talk.
//
// Begin with define.go, then the file with the tool's name.
//
// For all tools:
//   - define.go, args.go: what the model reads, and what it writes
//   - world.go: what the tools need from the rest of the program
//   - turn.go: what they remember of one turn
//   - places.go: "500,300", "#7" and names turned into points
//   - frame/: pictures of a window, cut and compared
//
// look: look.go. open: open.go.
//
// computer, in the order in which things happen:
//   - computer.go: may she move at all
//   - agree.go, job.go: the player's yes, the warning, and how it ends
//   - ahead.go: the first target is checked while she warns
//   - moves.go, move.go, make.go, settled.go: the moves
//   - hold.go: she waits while the player talks
//   - saying.go: a move in words
//
// What stops a move:
//   - refuse.go: whatever the window looks like
//   - check.go: what the picture and the system's list show
//   - judge.go: what the judging model says
//
// notice: notice.go begins to wait, waits.go keeps the list, saw.go looks.
package world
