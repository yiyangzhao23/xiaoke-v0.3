package settings

import (
	"encoding/json"
	"errors"
	"os"
	"slices"
	"sync"

	"xiaoke/internal/companion"
	"xiaoke/internal/wire"
)

// The simple choices. What each of them is stands in wire.Prefs, the same for
// the page, the file and the program. A new one needs a field there, its first
// value here, and a line in each if not everything is allowed.

func first() wire.Prefs {
	return wire.Prefs{Level: wire.Normal, Volume: 80, Talk: wire.Hold, HourCap: 1, Place: wire.Stage}
}

// ErrPrefs says that this is no choice that there is.
var ErrPrefs = errors.New("not a setting")

// each says what a setting may be, and how it is put back to its first value.
// The rest may be anything.
var each = []struct {
	ok   func(wire.Prefs) bool
	back func(p *wire.Prefs, first wire.Prefs)
}{
	{func(p wire.Prefs) bool { _, ok := companion.Levels[string(p.Level)]; return ok },
		func(p *wire.Prefs, f wire.Prefs) { p.Level = f.Level }},
	{func(p wire.Prefs) bool { return p.Volume >= 0 && p.Volume <= 100 },
		func(p *wire.Prefs, f wire.Prefs) { p.Volume = f.Volume }},
	{func(p wire.Prefs) bool { return p.Talk == wire.Hold || p.Talk == wire.Auto },
		func(p *wire.Prefs, f wire.Prefs) { p.Talk = f.Talk }},
	{func(p wire.Prefs) bool { return slices.Contains(p.PlayTalk.Values(), string(p.PlayTalk)) },
		func(p *wire.Prefs, f wire.Prefs) { p.PlayTalk = f.PlayTalk }},
	{func(p wire.Prefs) bool { return p.HourCap >= 0.1 && p.HourCap <= 20 },
		func(p *wire.Prefs, f wire.Prefs) { p.HourCap = f.HourCap }},
	{func(p wire.Prefs) bool { return slices.Contains(p.Place.Values(), string(p.Place)) },
		func(p *wire.Prefs, f wire.Prefs) { p.Place = f.Place }},
	{func(p wire.Prefs) bool { return len(p.Avatar) <= 300 },
		func(p *wire.Prefs, f wire.Prefs) { p.Avatar = f.Avatar }},
	{func(p wire.Prefs) bool { return len(p.Microphone) <= 300 },
		func(p *wire.Prefs, f wire.Prefs) { p.Microphone = f.Microphone }},
}

func check(p wire.Prefs) error {
	for _, setting := range each {
		if !setting.ok(p) {
			return ErrPrefs
		}
	}
	return nil
}

// kept is what a file has said: what is no setting any more has its first value
// again, and all the rest stays, the limit above all. A file that cannot be read
// at all is no reason not to start.
func kept(file []byte) wire.Prefs {
	p := first()
	var kind *json.UnmarshalTypeError
	if err := json.Unmarshal(file, &p); err != nil && !errors.As(err, &kind) {
		return first()
	}
	for _, setting := range each {
		if !setting.ok(p) {
			setting.back(&p, first())
		}
	}
	return p
}

// Chosen keeps the simple choices in File.
type Chosen struct {
	File string
	mu   sync.Mutex
	now  *wire.Prefs
}

func (c *Chosen) load() wire.Prefs {
	if c.now == nil {
		b, _ := os.ReadFile(c.File)
		p := kept(b)
		c.now = &p
	}
	return *c.now
}

// Get gives what is chosen now.
func (c *Chosen) Get() wire.Prefs {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.load()
}

// MayTell says whether she may mention that she could learn new movements: true
// the first time, and never again.
func (c *Chosen) MayTell() bool {
	c.mu.Lock()
	told := c.load().ToldLearns
	c.mu.Unlock()
	if !told {
		_, _ = c.Set([]byte(`{"toldLearns":true}`))
	}
	return !told
}

// Set changes what the JSON names and leaves the rest. It gives all of it. With
// ErrPrefs nothing has changed; any other error says that the change holds, but
// could not be written.
func (c *Chosen) Set(change []byte) (wire.Prefs, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	p := c.load()
	if json.Unmarshal(change, &p) != nil {
		return c.load(), ErrPrefs
	}
	if err := check(p); err != nil {
		return c.load(), err
	}
	c.now = &p
	b, _ := json.MarshalIndent(p, "", "  ")
	return p, keep(c.File, b)
}
