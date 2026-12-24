package settings

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"slices"
	"sync"

	"xiaoke/internal/keystore"
	"xiaoke/internal/provider"
)

// Models is which models she uses: ours, with the lines that the player's
// file changes. The settings page writes the same file.
type Models struct {
	File    string
	Keys    *keystore.Store
	Like    provider.Client // what her client has whichever models she uses
	Changed func()          // may be nil

	mu     sync.Mutex
	loaded bool
	theirs provider.Config // the file
	wrong  string          // why the file is not in use, or ""
}

func (v *Models) load() {
	if v.loaded {
		return
	}
	v.loaded = true
	b, err := os.ReadFile(v.File)
	if errors.Is(err, fs.ErrNotExist) {
		return
	}
	var c provider.Config
	if err == nil {
		c, err = provider.Parse(b)
	}
	if err == nil {
		err = usable(provider.Ours().With(c))
	}
	if err != nil {
		v.wrong = fmt.Sprintf("模型设置 %s 没有用上：%v。现在用的是自带的设置。", v.File, err)
		return
	}
	v.theirs = c
}

// Now is the configuration in use, and why the player's file is not, or "".
func (v *Models) Now() (provider.Config, string) {
	v.mu.Lock()
	defer v.mu.Unlock()
	v.load()
	return provider.Ours().With(v.theirs), v.wrong
}

// Client is her client with the configuration in use.
func (v *Models) Client() *provider.Client {
	c, _ := v.Now()
	return v.client(c, nil)
}

// client makes one for c. typed are keys not yet kept.
func (v *Models) client(c provider.Config, typed map[string]string) *provider.Client {
	return c.Client(v.Like, func(p provider.Place, m provider.Model) func() (string, error) {
		// What the settings do not offer has no key of its own.
		var r role
		address, asked := "", slices.IndexFunc(roles, func(r role) bool { return slices.Contains(r.places, p) })
		if asked >= 0 {
			r = roles[asked]
			address, _ = foreign(c, r)
		}
		return func() (string, error) {
			// The role's key belongs to the other service, if it has one.
			if asked >= 0 && (address == "" || m.Service == address) {
				if key := typed[r.name]; key != "" {
					return key, nil
				}
				if key, err := v.Keys.For(r.name).Key(); err == nil {
					return key, nil
				}
			}
			if m.Service == provider.Account {
				return v.Keys.Key()
			}
			return "", keystore.ErrNoKey
		}
	})
}

// copied is the player's lines, to write into. The caller has the lock.
func (v *Models) copied() provider.Config {
	return (provider.Config{Places: map[provider.Place]string{}}).With(v.theirs)
}

// change puts the player's lines in the file, and in use.
func (v *Models) change(f func(*provider.Config)) error {
	v.mu.Lock()
	v.load()
	next := v.copied()
	f(&next)
	err := usable(provider.Ours().With(next))
	if err == nil {
		if v.wrong != "" { // somebody wrote it by hand
			err = os.Rename(v.File, v.File+".wrong")
		}
	}
	if err == nil {
		b, _ := json.MarshalIndent(next, "", "  ")
		err = keep(v.File, b)
	}
	if err == nil {
		v.theirs, v.wrong = next, ""
	}
	v.mu.Unlock()
	if err == nil && v.Changed != nil {
		v.Changed()
	}
	return err
}
