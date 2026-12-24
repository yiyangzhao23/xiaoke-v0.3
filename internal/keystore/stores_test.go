// Keychains that are missing or fail, for the tests of this package.

package keystore

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"syscall"
	"testing"

	"github.com/godbus/dbus/v5"
	"github.com/zalando/go-keyring"
)

const key = "sk-test-0123456789abcdef"

// bus fixes whether the D-Bus session bus answers, so a test does not
// depend on the machine it runs on.
func bus(t *testing.T, err error) {
	old := sessionBus
	sessionBus = func() error { return err }
	t.Cleanup(func() { sessionBus = old })
}

// reply is an error answer from the D-Bus session bus.
func reply(name string) error {
	return dbus.Error{Name: name, Body: []any{"test"}}
}

// An outage is an error that means "no keychain service here", and the
// platforms whose rule says so: "secret service" is Linux and the BSDs.
// On any other platform the same error is foreign, and must stay unknown.
type outage struct {
	name, on string // on "" is every platform
	err, bus error
}

func outages() []outage {
	_, missing := exec.Command("/nonexistent/security").CombinedOutput()
	return []outage{
		// A session bus, no keyring daemon.
		{"no daemon", "secret service", reply("org.freedesktop.DBus.Error.ServiceUnknown"), nil},
		{"no owner", "secret service", reply("org.freedesktop.DBus.Error.NameHasNoOwner"), nil},
		{"daemon failed to start", "secret service", reply("org.freedesktop.DBus.Error.Spawn.ChildExited"), nil},
		// No session bus at all.
		{"no bus", "secret service", errors.New("dial unix /run/user/1000/bus: connect: no such file or directory"), errors.New("dial")},
		{"no security tool", "darwin", missing, nil},
		{"no logon session", "windows", syscall.Errno(1312), nil},
		{"unsupported platform", "", keyring.ErrUnsupportedPlatform, nil},
	}
}

func (o outage) hits(goos string) bool {
	if goos != "darwin" && goos != "windows" {
		goos = "secret service"
	}
	return o.on == "" || o.on == goos
}

// hostOutage is an outage of the platform the test runs on.
func hostOutage(t *testing.T) outage {
	for _, o := range outages() {
		if o.on != "" && o.hits(runtime.GOOS) {
			return o
		}
	}
	t.Fatal("no outage for " + runtime.GOOS)
	return outage{}
}

// unreadable puts something at path that cannot be read as a file or
// removed, on every platform: a directory with a file in it.
func unreadable(t *testing.T, path string) {
	if err := os.MkdirAll(filepath.Join(path, "x"), 0o700); err != nil {
		t.Fatal(err)
	}
}

// modesBind reports whether file modes can deny this process a read.
func modesBind() bool {
	// Windows has no mode bits: 000 only sets the read-only attribute, and
	// access follows the folder's ACL. Root reads any file.
	return runtime.GOOS != "windows" && os.Geteuid() != 0
}
