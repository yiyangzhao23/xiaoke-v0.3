//go:build !unix

// Systems without sessions.

package act

import "os/exec"

func ownSession(*exec.Cmd) {}
