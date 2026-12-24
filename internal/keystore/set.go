// Keeping a key: in the keychain, else in the file or in memory.

package keystore

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"

	"github.com/zalando/go-keyring"
)

// Set stores the key in the keychain if it accepts it, else in the file, or
// with NoFile in memory. It returns the backend used. A key in the other backend
// is removed.
func (s *Store) Set(key string) (string, error) {
	if !Valid(key) {
		return "", ErrInvalid
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.Session = ""
	if s.Keyring && keyring.Set(service, s.account(), key) == nil {
		if err := os.Remove(s.File); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return "", err
		}
		return "keychain", nil
	}
	if s.NoFile {
		s.Session = key
		if s.Keyring { // an older key there would come back with the next start
			_ = keyring.Delete(service, s.account())
		}
		if err := os.Remove(s.File); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return "", err
		}
		return "session", nil
	}
	if err := s.writeFile(key); err != nil {
		return "", err
	}
	if s.Keyring {
		_ = keyring.Delete(service, s.account())
	}
	return "file", nil
}

func (s *Store) writeFile(key string) error {
	if err := os.MkdirAll(filepath.Dir(s.File), 0o700); err != nil {
		return err
	}
	// A fresh temporary file gets mode 0600 whatever was there before, and
	// the rename replaces any looser file.
	tmp := s.File + ".tmp"
	os.Remove(tmp)
	f, err := os.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return err
	}
	_, err = f.WriteString(key + "\n")
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		return err
	}
	return os.Rename(tmp, s.File)
}
