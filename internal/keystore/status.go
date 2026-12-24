// What the stores say about the key, without giving it.

package keystore

import (
	"errors"
	"io/fs"
	"os"
	"strings"

	"github.com/zalando/go-keyring"
)

// Where reports which backend holds a present key: "session", "keychain",
// "file", or "" when none does. Status tells absent from unknown.
func (s *Store) Where() string {
	return s.Status().Store
}

// Status is what the stores say about the key. State is "present",
// "absent" only when every store reports a definite not-found or, for the
// keychain, that no keychain service is available, or "unknown" when any
// store failed to read or holds something that is not a valid key.
// Unreadable names those stores: "keychain", "file".
type Status struct {
	State      string
	Store      string // the store holding a present key
	Unreadable []string
	// KeychainUnavailable is set when no keychain service answers, so a
	// saved key goes to the file. See keychainUnavailable for the rule.
	KeychainUnavailable bool
}

// Status never reports a key as absent on a read error.
func (s *Store) Status() Status {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.Session != "" {
		return Status{State: "present", Store: "session"}
	}
	var st Status
	if s.Keyring {
		key, err := keyring.Get(service, s.account())
		switch {
		case err == nil && Valid(key):
			return Status{State: "present", Store: "keychain"}
		case err != nil && errors.Is(err, keyring.ErrNotFound):
		case err != nil && keychainUnavailable(err):
			st.KeychainUnavailable = true
		default:
			st.Unreadable = append(st.Unreadable, "keychain")
		}
	}
	data, err := os.ReadFile(s.File)
	switch {
	case err == nil && Valid(strings.TrimSpace(string(data))):
		return Status{State: "present", Store: "file"}
	case err == nil, !errors.Is(err, fs.ErrNotExist):
		st.Unreadable = append(st.Unreadable, "file")
	}
	st.State = "absent"
	if len(st.Unreadable) > 0 {
		st.State = "unknown"
	}
	return st
}
