package act

import (
	"testing"
	"time"
)

// The keeper starts, listens and goes when we go. Nothing is pressed here, so
// it sends nothing: this also runs on a Mac over ssh.
func TestKeeper(t *testing.T) {
	if newOwn() == nil {
		t.Skip("no display")
	}
	k, err := newKeeper()
	if err != nil {
		t.Fatal(err)
	}
	start := time.Now()
	if k.tell(pressed{Button: true}) != nil || k.tell(pressed{}) != nil {
		t.Error("it does not listen")
	}
	k.end()
	if d := time.Since(start); d > 5*time.Second || !k.cmd.ProcessState.Success() {
		t.Error("it did not go: ", d, k.cmd.ProcessState)
	}
}
