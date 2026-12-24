// Package act lets 小可 use the mouse for the player: only when asked, only
// in the window the player shares. What she does, and whether the player has
// agreed, is decided in internal/world.
//
// The mouse is moved by a separate open-source program, Cua Driver, which runs
// as a child process. Begin with window.go, then driver.go.
//
// Using a window:
//   - window.go: windows, points, pictures, and the interface Reach
//   - driver.go, moves.go, things.go: what the driver does for it
//   - child.go: the driver's process and how it is asked
//   - own.go, own_*.go: the few events that we send ourselves, by system
//   - find.go: which window the player shares
//
// Never too much:
//   - guard.go: the player's hand on the mouse or the keys
//   - end.go: is it still that window, and nothing on top?
//   - keep.go, keep_*.go: a second process lets go if this one dies
//   - words.go: words about money, passwords, deleting and sending
//   - permit_*.go: the system's leave to use the mouse
package act
