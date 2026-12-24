package keystore

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"github.com/zalando/go-keyring"
)

// A read error is never absence: an unreadable file or a keychain that
// errors on read leaves the status unknown, naming the store.
func TestStatusNeverAbsentOnReadError(t *testing.T) {
	bus(t, nil)
	keyring.MockInit()
	dir := filepath.Join(t.TempDir(), "xiaoke")
	s := &Store{File: filepath.Join(dir, "deepseek-key"), Keyring: true}
	if st := s.Status(); st.State != "absent" || len(st.Unreadable) != 0 {
		t.Fatal("nothing stored", st)
	}
	check := func(what string) {
		if st := s.Status(); st.State != "unknown" || strings.Join(st.Unreadable, ",") != "file" || s.Where() != "" {
			t.Fatal(what, st)
		}
		if err := s.Clear(); err == nil {
			t.Fatal(what, "clear succeeded on an undeletable file")
		}
		if st := s.Status(); st.State != "unknown" {
			t.Fatal(what, "after failed clear", st)
		}
	}
	unreadable(t, s.File)
	check("a directory at the file's path")
	os.RemoveAll(s.File)
	if modesBind() {
		os.WriteFile(s.File, []byte(key), 0o000)
		os.Chmod(dir, 0o500)
		t.Cleanup(func() { os.Chmod(dir, 0o700) })
		check("mode 000 inside a 0500 directory")
		os.Chmod(dir, 0o700)
		os.Remove(s.File)
	}
	// A keychain that errors on read, with no file.
	keyring.MockInitWithError(errors.New("locked"))
	if st := s.Status(); st.State != "unknown" || strings.Join(st.Unreadable, ",") != "keychain" {
		t.Fatal("keychain error", st)
	}
	// Both, and content that is not a key.
	os.WriteFile(s.File, []byte("not a key"), 0o600)
	if st := s.Status(); st.State != "unknown" || strings.Join(st.Unreadable, ",") != "keychain,file" {
		t.Fatal("both", st)
	}
	// A present key wins over another store's error.
	os.WriteFile(s.File, []byte(key), 0o600)
	if st := s.Status(); st.State != "present" || st.Store != "file" {
		t.Fatal("present", st)
	}
	// A keychain service that answered and failed stays unknown: a dismissed
	// unlock prompt, a denial, a timeout.
	os.Remove(s.File)
	for _, err := range []error{
		errors.New("failed to unlock correct collection '/org/freedesktop/secrets/aliases/default'"),
		reply("org.freedesktop.DBus.Error.AccessDenied"),
		reply("org.freedesktop.DBus.Error.NoReply"),
		reply("org.freedesktop.Secret.Error.IsLocked"),
	} {
		keyring.MockInitWithError(err)
		if st := s.Status(); st.State != "unknown" || st.KeychainUnavailable || strings.Join(st.Unreadable, ",") != "keychain" {
			t.Fatal(err, st)
		}
		if err := s.Clear(); err == nil {
			t.Fatal("clear succeeded on a failing keychain")
		}
	}
	// An unavailable keychain does not hide an unreadable file.
	o := hostOutage(t)
	bus(t, o.bus)
	keyring.MockInitWithError(o.err)
	unreadable(t, s.File)
	if st := s.Status(); st.State != "unknown" || !st.KeychainUnavailable || strings.Join(st.Unreadable, ",") != "file" {
		t.Fatal("unavailable keychain, unreadable file", st)
	}
}

// A first launch where no keychain service answers: the key has nowhere to
// be but the file, so with no file the state is absent, not unknown. The
// host's own rule decides; an outage of another platform is an unrecognised
// error here, and stays unknown.
func TestUnavailableKeychainIsAbsent(t *testing.T) {
	for _, o := range outages() {
		t.Run(o.name, func(t *testing.T) {
			hit := o.hits(runtime.GOOS)
			bus(t, o.bus)
			keyring.MockInitWithError(o.err)
			empty := func(st Status) bool {
				if hit {
					return st.State == "absent" && st.KeychainUnavailable && len(st.Unreadable) == 0
				}
				return st.State == "unknown" && !st.KeychainUnavailable && strings.Join(st.Unreadable, ",") == "keychain"
			}
			s := &Store{File: filepath.Join(t.TempDir(), "xiaoke", "deepseek-key"), Keyring: true}
			if st := s.Status(); !empty(st) {
				t.Fatal("fresh", st)
			}
			if where, err := s.Set(key); err != nil || where != "file" {
				t.Fatal(where, err)
			}
			if st := s.Status(); st.State != "present" || st.Store != "file" {
				t.Fatal("saved", st)
			}
			if err := s.Clear(); (err == nil) != hit {
				t.Fatal("clear", err)
			}
			if _, err := os.Stat(s.File); !errors.Is(err, os.ErrNotExist) {
				t.Fatal("file not removed", err)
			}
			if st := s.Status(); !empty(st) {
				t.Fatal("cleared", st)
			}
		})
	}
}
