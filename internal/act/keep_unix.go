//go:build unix

// The keeper in a session of its own, where there are sessions.

package act

import (
	"os/exec"
	"syscall"
)

// ownSession: closing the Terminal must not end the keeper too.
func ownSession(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{Setsid: true} }
