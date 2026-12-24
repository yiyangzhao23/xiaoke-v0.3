//go:build !darwin

// Systems that ask for no leave.

package act

// Permit: only macOS asks the player before a program may use the mouse.
func (d *Driver) Permit(bool) bool { return true }
