// Telling a computer without a keychain from a keychain that failed.

package keystore

import (
	"errors"
	"io/fs"
	"os/exec"
	"runtime"
	"strings"
	"syscall"

	"github.com/godbus/dbus/v5"
	"github.com/zalando/go-keyring"
)

// sessionBus reports whether the D-Bus session bus can be reached. Tests
// replace it.
var sessionBus = func() error {
	_, err := dbus.SessionBus()
	return err
}

// errNoLogonSession is Windows' ERROR_NO_SUCH_LOGON_SESSION.
const errNoLogonSession = syscall.Errno(1312)

// keychainUnavailable reports whether a keychain error means that no
// keychain service answers on this machine, as opposed to a keychain that
// answered and failed. An unavailable keychain counts as holding no key: it
// can neither give one nor take one, so saving goes to the file. A keychain
// that answered and failed may still hold the key, so its state is unknown.
// The rule follows go-keyring v0.2.6's providers:
//
//   - Every platform: keyring.ErrUnsupportedPlatform, no provider for GOOS.
//   - Linux and the BSDs (Secret Service over D-Bus): the session bus cannot
//     be reached, or it answers that no service owns org.freedesktop.secrets
//     (ServiceUnknown, NameHasNoOwner) or that starting one failed (Spawn.*).
//     That is, no keyring daemon runs or can run.
//   - macOS (/usr/bin/security): the tool cannot be run at all.
//   - Windows (Credential Manager): ERROR_NO_SUCH_LOGON_SESSION, a logon
//     session without a credential store.
//
// Anything else is a read error: a locked collection, a dismissed unlock
// prompt, a timeout, a denial, or a tool that ran and failed.
func keychainUnavailable(err error) bool {
	return unavailableOn(runtime.GOOS, err, sessionBus)
}

func unavailableOn(goos string, err error, bus func() error) bool {
	if err == nil || errors.Is(err, keyring.ErrNotFound) {
		return false
	}
	if errors.Is(err, keyring.ErrUnsupportedPlatform) {
		return true
	}
	switch goos {
	case "darwin":
		var exit *exec.ExitError
		return !errors.As(err, &exit) && (errors.Is(err, exec.ErrNotFound) || errors.Is(err, fs.ErrNotExist))
	case "windows":
		return errors.Is(err, errNoLogonSession)
	}
	var reply dbus.Error
	if errors.As(err, &reply) {
		return reply.Name == "org.freedesktop.DBus.Error.ServiceUnknown" ||
			reply.Name == "org.freedesktop.DBus.Error.NameHasNoOwner" ||
			strings.HasPrefix(reply.Name, "org.freedesktop.DBus.Error.Spawn.")
	}
	// Not a reply from the bus: either no bus to talk to, or a failure after
	// talking to it, such as a dismissed unlock prompt.
	return bus() != nil
}
