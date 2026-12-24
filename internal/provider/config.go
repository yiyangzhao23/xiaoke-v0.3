// Which models she uses. That is data: models.json is ours, and a file of the
// player's in the same form changes any line of it. Nothing else in the program
// knows a model by its name.

package provider

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"slices"
	"strings"

	"xiaoke/internal/recognizer"
)

// Config is the whole of it.
type Config struct {
	Models []Model          `json:"models,omitempty"`
	Places map[Place]string `json:"places,omitempty"`
	// Offers is the model for a place that is empty until the player asks for
	// it in the settings.
	Offers map[Place]string `json:"offers,omitempty"`
}

//go:embed models.json
var ours []byte

// Ours is the configuration she comes with.
func Ours() Config {
	c, err := Parse(ours)
	if err == nil {
		err = c.Check()
	}
	if err != nil {
		panic(err) // it is part of the program
	}
	return c
}

// Parse reads a configuration, whole or in part. What it does not know it
// refuses, so that a slip of the pen does not pass unseen.
func Parse(b []byte) (Config, error) {
	var c Config
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if err := d.Decode(&c); err != nil {
		return Config{}, fmt.Errorf("不是完整的 JSON，或有不认识的字段（%v）", err)
	}
	if _, err := d.Token(); err != io.EOF {
		return Config{}, errors.New("JSON 后面还有多余的内容")
	}
	seen := map[string]bool{}
	for _, m := range c.Models {
		if m.Name == "" || seen[m.Name] {
			return Config{}, fmt.Errorf("models 里有一行的 name 是空的或重复了（“%s”）", m.Name)
		}
		seen[m.Name] = true
	}
	return c, nil
}

// With is c with the lines of change: a model of the same name is replaced
// whole, a place gets the model named there.
func (c Config) With(change Config) Config {
	out := Config{Models: slices.Clone(c.Models), Places: maps.Clone(c.Places), Offers: map[Place]string{}}
	maps.Copy(out.Offers, c.Offers)
	maps.Copy(out.Offers, change.Offers)
	for _, m := range change.Models {
		if i := out.index(m.Name); i >= 0 {
			out.Models[i] = m
		} else {
			out.Models = append(out.Models, m)
		}
	}
	maps.Copy(out.Places, change.Places)
	return out
}

func (c Config) index(name string) int {
	return slices.IndexFunc(c.Models, func(m Model) bool { return m.Name == name })
}

// At is the model that has a place.
func (c Config) At(p Place) Model {
	if i := c.index(c.Places[p]); i >= 0 {
		return c.Models[i]
	}
	return Model{}
}

// Check says in one clause what is wrong with a whole configuration.
func (c Config) Check() error {
	for _, m := range c.Models {
		if why := m.wrong(); why != "" {
			return fmt.Errorf("模型 “%s” %s", m.Name, why)
		}
	}
	for p := range c.Places {
		if needs[p] == nil {
			return fmt.Errorf("places 里没有 “%s” 这个位置", p)
		}
	}
	for p, name := range c.Offers {
		if i := c.index(name); i < 0 || p != Compose || !slices.Contains(c.Models[i].Can, "writing") {
			return fmt.Errorf("offers 里的 “%s” 不对：只有 compose 能写，要一个 can 里有 writing 的模型", p)
		}
	}
	for _, p := range slices.Sorted(maps.Keys(needs)) {
		m := c.At(p)
		if p == Compose && c.Places[p] == "" {
			continue
		}
		if m.Name == "" {
			return fmt.Errorf("位置 %s 要的模型 “%s” 不在 models 里", p, c.Places[p])
		}
		for _, can := range needs[p] {
			if !slices.Contains(m.Can, can) {
				return fmt.Errorf("位置 %s 需要 %s，模型 “%s” 的 can 里没有", p, can, m.Name)
			}
		}
	}
	return nil
}

// OwnEars is the recognizer for this computer: the one that hears her player, or
// the first there is while a service does.
func (c Config) OwnEars() recognizer.Recognizer {
	for _, m := range append([]Model{c.At(Hear)}, c.Models...) {
		if m.Service == Here {
			r, _ := recognizer.Named(m.ID)
			return r
		}
	}
	return recognizer.Recognizer{} // ours has one
}

// Client is like, with a model in every place. key gives the key for each.
func (c Config) Client(like Client, key func(Place, Model) func() (string, error)) *Client {
	slot := func(p Place) Slot {
		m := c.At(p)
		s := Slot{Model: m, Place: p, Base: strings.TrimRight(m.Service, "/"), Key: key(p, m), Open: loopback(m.Service)}
		if m.Service == Account {
			s.Base = like.account()
		}
		return s
	}
	n := like
	n.Talk, n.Play, n.See = slot(Talk), slot(Play), slot(See)
	n.Attention, n.Hear, n.Voice, n.Compose = slot(Attention), slot(Hear), slot(Voice), slot(Compose)
	return &n
}
