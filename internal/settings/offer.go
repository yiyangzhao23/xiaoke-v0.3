package settings

import (
	"errors"
	"reflect"
	"slices"

	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

// address is a service as the page shows it.
func (v *Models) address(service string) string {
	if service == provider.Account {
		return v.base()
	}
	return service
}

func (v *Models) base() string {
	if v.Like.Base != "" {
		return v.Like.Base
	}
	return provider.OpenRouter
}

// shown is what the page shows for a role: a service of the player's own.
func (v *Models) shown(c provider.Config, r role) wire.Slot {
	first := provider.Ours()
	for _, p := range r.places {
		m := c.At(p)
		if reflect.DeepEqual(m, first.At(p)) || m.Label != "" || m.Service == provider.Here {
			continue
		}
		return wire.Slot{Own: true, Address: v.address(m.Service), Model: m.ID, Speaker: m.Speaker}
	}
	return wire.Slot{}
}

// Page gives what the settings page needs to know.
func (v *Models) Page() wire.Models {
	c, wrong := v.Now()
	var voices []wire.Voice
	for _, m := range c.Models {
		if m.Label != "" {
			voices = append(voices, wire.Voice{Name: m.Name, Label: m.Label})
		}
	}
	slots := map[string]wire.Slot{}
	for _, r := range roles {
		slots[r.name] = v.shown(c, r)
	}
	return wire.Models{Voices: voices, Voice: c.Places[provider.Voice], Slots: slots, Wrong: wrong,
		Learns: c.Places[provider.Compose] != ""}
}

// ErrNoVoice says that there is no such voice on offer.
var ErrNoVoice = errors.New("no such voice")

// TakeVoice takes one of the voices on offer.
func (v *Models) TakeVoice(name string) error {
	c, _ := v.Now()
	if !slices.ContainsFunc(c.Models, func(m provider.Model) bool { return m.Name == name && m.Label != "" }) {
		return ErrNoVoice
	}
	err := v.change(func(c *provider.Config) {
		drop(c, speaking)
		c.Places[provider.Voice] = name
	})
	if err == nil {
		_ = v.Keys.For(speaking.name).Clear() // the player's own voice, if there was one, has gone
	}
	return err
}

// Offers says whether there is somebody to write new movements for her.
func (v *Models) Offers() bool {
	c, _ := v.Now()
	return c.Offers[provider.Compose] != ""
}

// Learn has new movements written for her, or no longer.
func (v *Models) Learn(on bool) error {
	c, _ := v.Now()
	writer := ""
	if on {
		writer = c.Offers[provider.Compose]
	}
	return v.change(func(c *provider.Config) { c.Places[provider.Compose] = writer })
}
