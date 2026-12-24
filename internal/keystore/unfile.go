// Taking keys out of files, on a system where no key may be in one.

package keystore

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"github.com/zalando/go-keyring"
)

// Unfile takes keys out of files that are still there, for this store and
// every role's: into the keychain, or into memory if it refuses. The files
// are removed either way.
func (s *Store) Unfile() error {
	all := []*Store{s}
	kept, _ := filepath.Glob(filepath.Join(filepath.Dir(s.File), "key-*"))
	for _, f := range kept {
		if role := strings.TrimPrefix(filepath.Base(f), "key-"); !strings.HasSuffix(role, ".tmp") {
			all = append(all, s.For(role))
		}
	}
	var failed []error
	for _, k := range all {
		k.mu.Lock()
		data, err := os.ReadFile(k.File)
		if key := strings.TrimSpace(string(data)); err == nil && Valid(key) {
			if old, err := keyring.Get(service, k.account()); err != nil || !Valid(old) {
				if keyring.Set(service, k.account(), key) != nil {
					k.Session = key
				}
			}
		}
		for _, f := range []string{k.File, k.File + ".tmp"} {
			if err := os.Remove(f); err != nil && !errors.Is(err, fs.ErrNotExist) {
				failed = append(failed, err)
			}
		}
		k.mu.Unlock()
	}
	return errors.Join(failed...)
}
