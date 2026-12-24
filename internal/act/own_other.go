//go:build !darwin && !linux

// Systems on which we cannot send events ourselves.

package act

// Without this piece she neither drags nor holds.
func newOwn() events { return nil }
