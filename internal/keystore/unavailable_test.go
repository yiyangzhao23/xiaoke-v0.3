package keystore

import (
	"errors"
	"os"
	"os/exec"
	"syscall"
	"testing"

	"github.com/zalando/go-keyring"
)

// The rule for each platform, on the error shapes go-keyring returns there.
func TestUnavailableRule(t *testing.T) {
	up := func() error { return nil }
	down := func() error { return errors.New("no bus") }
	_, missing := exec.Command("/nonexistent/security").CombinedOutput()
	// A tool that ran and failed: this test binary, with a flag it lacks.
	self, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	ran := exec.Command(self, "-no-such-flag").Run()
	var exit *exec.ExitError
	if !errors.As(ran, &exit) {
		t.Fatal("not an exit status", ran)
	}
	for _, goos := range []string{"linux", "freebsd", "darwin", "windows"} {
		for _, o := range outages() {
			bus := func() error { return o.bus }
			if got := unavailableOn(goos, o.err, bus); got != o.hits(goos) {
				t.Errorf("%s, %s: unavailable %v", goos, o.name, got)
			}
		}
	}
	for _, c := range []struct {
		goos string
		err  error
		bus  func() error
		want bool
	}{
		{"linux", keyring.ErrNotFound, down, false},
		{"linux", keyring.ErrUnsupportedPlatform, up, true},
		{"linux", reply("org.freedesktop.DBus.Error.ServiceUnknown"), up, true},
		{"linux", reply("org.freedesktop.DBus.Error.NameHasNoOwner"), up, true},
		{"linux", reply("org.freedesktop.DBus.Error.Spawn.ExecFailed"), up, true},
		{"linux", reply("org.freedesktop.DBus.Error.AccessDenied"), down, false},
		{"linux", reply("org.freedesktop.DBus.Error.NoReply"), down, false},
		{"linux", errors.New("dial unix: no such file"), down, true},
		{"linux", errors.New("failed to unlock correct collection"), up, false},
		{"freebsd", reply("org.freedesktop.DBus.Error.ServiceUnknown"), up, true},
		{"darwin", missing, up, true},
		{"darwin", exec.ErrNotFound, up, true},
		{"darwin", ran, down, false},
		{"darwin", errors.New("User interaction is not allowed."), down, false},
		{"darwin", reply("org.freedesktop.DBus.Error.ServiceUnknown"), down, false},
		{"windows", syscall.Errno(1312), down, true},
		{"windows", syscall.Errno(5), down, false},
		{"windows", keyring.ErrUnsupportedPlatform, down, true},
	} {
		if got := unavailableOn(c.goos, c.err, c.bus); got != c.want {
			t.Errorf("%s %v: unavailable %v, want %v", c.goos, c.err, got, c.want)
		}
	}
}
