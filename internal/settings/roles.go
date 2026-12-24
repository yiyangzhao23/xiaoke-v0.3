package settings

import (
	"fmt"
	"slices"
	"strings"

	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

// role is what the settings page lets the player change in one go. Its
// places share one key.
type role struct {
	name   string
	places []provider.Place
}

var speaking = role{"voice", []provider.Place{provider.Voice}}

var roles = []role{
	{"chat", []provider.Place{provider.Talk, provider.Play, provider.See}},
	{"hear", []provider.Place{provider.Hear}},
	speaking,
	{"judge", []provider.Place{provider.Attention}},
}

// usable says why a configuration cannot be used, or nil.
func usable(c provider.Config) error {
	if err := c.Check(); err != nil {
		return err
	}
	for _, r := range roles {
		if _, err := foreign(c, r); err != nil {
			return err
		}
	}
	return nil
}

// foreign is the service of a role that is not the account's own, or "". There
// is one key for it, and that must not go to a second one.
func foreign(c provider.Config, r role) (string, error) {
	address := ""
	for _, p := range r.places {
		s := c.At(p).Service
		if s == provider.Account || s == provider.Here || s == address {
			continue
		}
		if address != "" {
			return "", fmt.Errorf("位置 %v 共用一个 Key，不能分给两家服务", r.places)
		}
		address = s
	}
	return address, nil
}

// theirs names the line of a model that the page has written for a place.
func theirs(p provider.Place) string { return "own-" + string(p) }

// drop takes what the page may have written for a role out again.
func drop(c *provider.Config, r role) {
	for _, p := range r.places {
		delete(c.Places, p)
		c.Models = slices.DeleteFunc(c.Models, func(m provider.Model) bool { return m.Name == theirs(p) })
	}
}

// line is the model for a place when the player has filled in another
// service. What is known of ours holds for it too, for want of better, but
// not the options, which only ours understands.
func (v *Models) line(p provider.Place, o wire.Slot) provider.Model {
	first := provider.Ours()
	m := first.At(p)
	if m.Service == provider.Here {
		m = first.Models[slices.IndexFunc(first.Models, func(x provider.Model) bool {
			return x.Service != provider.Here && slices.Contains(x.Can, m.Can[0])
		})]
	}
	if o.Model != m.ID {
		m = m.Unmeasured()
	}
	m.Name, m.ID, m.Speaker = theirs(p), o.Model, o.Speaker
	m.Label, m.Note, m.Options, m.PerCharacter = "", nil, nil, 0
	if m.Service = strings.TrimRight(o.Address, "/"); m.Service == v.base() {
		m.Service = provider.Account
		return m
	}
	if m.Detail.Fine != "" {
		m.Detail.Fine = "high" // the finest that others know
	}
	m.Form = p == provider.Hear // as most services take recordings
	return m
}
