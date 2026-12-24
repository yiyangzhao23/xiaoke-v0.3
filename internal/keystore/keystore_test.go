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

func TestKeychainFirst(t *testing.T) {
	keyring.MockInit()
	s := &Store{File: filepath.Join(t.TempDir(), "x", "k"), Keyring: true}
	if where, err := s.Set(key); err != nil || where != "keychain" {
		t.Fatal(where, err)
	}
	if _, err := os.Stat(s.File); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("file written with a working keychain")
	}
	if got, err := s.Key(); err != nil || got != key || s.Where() != "keychain" {
		t.Fatal(err)
	}
	if err := s.Clear(); err != nil || s.Where() != "" {
		t.Fatal("not cleared")
	}
	if _, err := keyring.Get(service, "openrouter-api-key"); !errors.Is(err, keyring.ErrNotFound) {
		t.Fatal("keychain still holds the key")
	}
}

func TestFileFallback(t *testing.T) {
	bus(t, nil)
	keyring.MockInitWithError(errors.New("no secret service"))
	dir := t.TempDir()
	s := &Store{File: filepath.Join(dir, "xiaoke", "deepseek-key"), Keyring: true}
	// A pre-existing loose file must end up 0600.
	os.MkdirAll(filepath.Dir(s.File), 0o700)
	os.WriteFile(s.File, []byte("old"), 0o644)
	os.WriteFile(s.File+".tmp", []byte("stale"), 0o644)
	if where, err := s.Set(key); err != nil || where != "file" {
		t.Fatal(where, err)
	}
	info, err := os.Stat(s.File)
	if err != nil {
		t.Fatal(err)
	}
	// Windows reports 0666 and 0777 whatever was asked for.
	if runtime.GOOS != "windows" {
		if info.Mode().Perm() != 0o600 {
			t.Fatal("mode", info.Mode())
		}
		if d, _ := os.Stat(filepath.Dir(s.File)); d.Mode().Perm() != 0o700 {
			t.Fatal("dir mode", d.Mode())
		}
	}
	if got, _ := s.Key(); got != key || s.Where() != "file" {
		t.Fatal("read back")
	}
	// The unreachable keychain cannot be confirmed empty: Clear says so,
	// and still removes the file.
	var ce *ClearError
	if err := s.Clear(); !errors.As(err, &ce) || strings.Join(ce.Stores, ",") != "keychain" {
		t.Fatal(err)
	}
	if _, err := os.Stat(s.File); !errors.Is(err, os.ErrNotExist) || s.Where() != "" {
		t.Fatal("file not removed")
	}
}

func TestValidationAndSession(t *testing.T) {
	keyring.MockInit()
	s := &Store{File: filepath.Join(t.TempDir(), "k"), Keyring: true}
	for _, bad := range []string{"", "short", "sk-has space-0123", "sk-newline\n0123456", "sk-中文-0123456789"} {
		if _, err := s.Set(bad); !errors.Is(err, ErrInvalid) {
			t.Fatalf("%q accepted", bad)
		}
	}
	s.Session = key
	if got, _ := s.Key(); got != key || s.Where() != "session" {
		t.Fatal("session key")
	}
	s.Clear()
	if _, err := s.Key(); !errors.Is(err, ErrNoKey) {
		t.Fatal("session survived clear")
	}
}

func TestClearReportsEveryFailure(t *testing.T) {
	keyring.MockInit()
	// Nothing stored anywhere: cleared.
	s := &Store{File: filepath.Join(t.TempDir(), "none"), Keyring: true}
	if err := s.Clear(); err != nil {
		t.Fatal("missing entries", err)
	}
	// A keychain entry and an undeletable file: the keychain entry goes,
	// the file is named.
	if _, err := s.Set(key); err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "x"), nil, 0o600)
	s.File = dir
	var ce *ClearError
	if err := s.Clear(); !errors.As(err, &ce) || strings.Join(ce.Stores, ",") != "file" {
		t.Fatal(err)
	}
	if _, err := keyring.Get(service, "openrouter-api-key"); !errors.Is(err, keyring.ErrNotFound) {
		t.Fatal("keychain entry kept")
	}
}

// On a Mac no key is ever in a file.
func TestNoFile(t *testing.T) {
	dir := t.TempDir()
	left := func(name string) { os.WriteFile(filepath.Join(dir, name), []byte(key+"\n"), 0o600) }
	files := func() int { all, _ := os.ReadDir(dir); return len(all) }
	open := func() *Store {
		s := &Store{File: filepath.Join(dir, "openrouter-key"), Keyring: true, NoFile: true}
		if err := s.Unfile(); err != nil {
			t.Fatal(err)
		}
		return s
	}
	keyring.MockInitWithError(errors.New("refused"))
	left("openrouter-key")
	left("openrouter-key.tmp")
	left("key-chat")
	s := open()
	if got, _ := s.Key(); files() != 0 || got != key || s.Where() != "session" {
		t.Fatal(files(), s.Where())
	}
	if got, _ := s.For("chat").Key(); got != key {
		t.Fatal("another service's key was lost")
	}
	other := "another-key-0123456789"
	if where, err := s.For("hear").Set(other); err != nil || where != "session" || files() != 0 {
		t.Fatal(where, err, files())
	}
	if got, _ := s.For("hear").Key(); got != other {
		t.Fatal("not kept for this run")
	}
	if where, err := s.Set(other); err != nil || where != "session" || files() != 0 {
		t.Fatal(where, err, files())
	}
	// The next start knows nothing of it.
	if _, err := open().Key(); !errors.Is(err, ErrNoKey) {
		t.Fatal(err)
	}
	// A keychain that works takes a key left in a file, and later ones.
	keyring.MockInit()
	left("openrouter-key")
	if s = open(); files() != 0 || s.Where() != "keychain" {
		t.Fatal(files(), s.Where())
	}
	s.Session = key
	if where, _ := s.Set(other); where != "keychain" {
		t.Fatal(where)
	}
	if got, _ := s.Key(); got != other {
		t.Fatal("an older key of this run hides the new one")
	}
}
