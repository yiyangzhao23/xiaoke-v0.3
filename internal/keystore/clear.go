// Taking the key out of every store.

package keystore

import (
	"errors"
	"io/fs"
	"os"
	"strings"

	"github.com/zalando/go-keyring"
)

// ClearError names each backend that could not be cleared: "keychain",
// "file" or both. A backend with no entry, or an unavailable keychain,
// counts as cleared.
type ClearError struct {
	Stores []string
	Errs   []error
}

func (e *ClearError) Error() string {
	return "clear " + strings.Join(e.Stores, ", ") + ": " + errors.Join(e.Errs...).Error()
}

// Unwrap gives what each store said.
func (e *ClearError) Unwrap() []error { return e.Errs }

// Clear removes the key from every backend, including the session. It tries
// every backend even when one fails, and reports every failure.
func (s *Store) Clear() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.Session = ""
	var failed ClearError
	if s.Keyring {
		err := keyring.Delete(service, s.account())
		if err != nil && !errors.Is(err, keyring.ErrNotFound) && !keychainUnavailable(err) {
			failed.Stores = append(failed.Stores, "keychain")
			failed.Errs = append(failed.Errs, err)
		}
	}
	if err := os.Remove(s.File); err != nil && !errors.Is(err, fs.ErrNotExist) {
		failed.Stores = append(failed.Stores, "file")
		failed.Errs = append(failed.Errs, err)
	}
	if len(failed.Stores) > 0 {
		return &failed
	}
	return nil
}
