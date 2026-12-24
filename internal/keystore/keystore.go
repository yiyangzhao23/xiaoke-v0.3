// One key and the places where it can be.

package keystore

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"

	"github.com/zalando/go-keyring"
)

const service = "xiaoke"

// ErrNoKey: no store has a key.
var ErrNoKey = errors.New("no key stored")

// ErrInvalid is what the player reads when a key cannot be one.
var ErrInvalid = errors.New("Key 格式无效")

// Valid is the only check on a key's shape: 12–256 printable ASCII, no
// whitespace.
func Valid(key string) bool {
	if len(key) < 12 || len(key) > 256 {
		return false
	}
	for _, c := range key {
		if c <= ' ' || c > '~' {
			return false
		}
	}
	return true
}

// Store keeps one key. Session holds a key in memory only, for a run that
// supplies it on standard input, and is never persisted.
type Store struct {
	mu      sync.Mutex
	File    string // fallback path; mode 0600 in a 0700 directory
	Keyring bool   // try the OS keychain first
	Session string
	Account string // its name in the keychain; "" is the signed-in account's key
	// NoFile keeps a key the keychain refuses in Session and never in File.
	NoFile bool
	roles  map[string]*Store
}

// Default stores under the user config directory and tries the keychain.
func Default() (*Store, error) {
	dir, err := os.UserConfigDir()
	if err != nil {
		return nil, err
	}
	return &Store{File: filepath.Join(dir, "xiaoke", "openrouter-key"), Keyring: true, NoFile: runtime.GOOS == "darwin"}, nil
}

func (s *Store) account() string {
	if s.Account != "" {
		return s.Account
	}
	return "openrouter-api-key"
}

// For is where another service's key is kept, beside this one.
// It is the same one every time, because it may hold the key only in memory.
func (s *Store) For(role string) *Store {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.roles[role] == nil {
		if s.roles == nil {
			s.roles = map[string]*Store{}
		}
		s.roles[role] = &Store{File: filepath.Join(filepath.Dir(s.File), "key-"+role), Keyring: s.Keyring, Account: "key-" + role, NoFile: s.NoFile}
	}
	return s.roles[role]
}

// Key is for the provider adapters only.
func (s *Store) Key() (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	key, _, err := s.get()
	return key, err
}

func (s *Store) get() (string, string, error) {
	if s.Session != "" {
		return s.Session, "session", nil
	}
	if s.Keyring {
		if key, err := keyring.Get(service, s.account()); err == nil && Valid(key) {
			return key, "keychain", nil
		}
	}
	data, err := os.ReadFile(s.File)
	if err == nil {
		if key := strings.TrimSpace(string(data)); Valid(key) {
			return key, "file", nil
		}
	}
	return "", "", ErrNoKey
}
