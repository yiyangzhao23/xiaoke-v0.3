package settings

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"image/jpeg"
	"time"

	"xiaoke/internal/keystore"
	"xiaoke/internal/provider"
	"xiaoke/internal/sound"
	"xiaoke/internal/wire"
)

// Take puts what the page asks for, by role, in use, when each of the services has
// answered. forgets: a key could not be kept for the next start.
func (v *Models) Take(ctx context.Context, in map[string]wire.NewSlot) (forgets bool, no *wire.NotTaken) {
	for _, r := range roles {
		if why := wrong(in[r.name]); why != "" {
			return false, &wire.NotTaken{Role: r.name, Why: why}
		}
	}
	change := v.asked(in)
	if no := v.try(ctx, in, change); no != nil {
		return false, no
	}
	if forgets, no = v.keepKeys(in); no != nil {
		return false, no
	}
	if change != nil && v.change(change) != nil {
		return false, &wire.NotTaken{Why: wire.NotSaved}
	}
	return forgets, nil
}

// wrong is what is wrong with a service before anybody has asked it, or "".
func wrong(o wire.NewSlot) wire.SlotProblem {
	switch {
	case !o.Own:
		return ""
	case provider.CheckAddress(o.Address) != nil || o.Model == "" || len(o.Model)+len(o.Speaker) > 500:
		return wire.NoAddress
	case o.Key != "" && !keystore.Valid(o.Key):
		return wire.SlotProblem(wire.Auth)
	}
	return ""
}

// asked is the change of the configuration that the page asks for, or nil. A
// role that stays as it is shown keeps whatever the player wrote by hand.
func (v *Models) asked(in map[string]wire.NewSlot) func(*provider.Config) {
	now, _ := v.Now()
	var other []role
	for _, r := range roles {
		if want(in[r.name]) != v.shown(now, r) {
			other = append(other, r)
		}
	}
	if other == nil {
		return nil
	}
	return func(c *provider.Config) {
		for _, r := range other {
			drop(c, r)
			if o := want(in[r.name]); o.Own {
				for _, p := range r.places {
					c.Models = append(c.Models, v.line(p, o))
					c.Places[p] = theirs(p)
				}
			}
		}
	}
}

// want leaves out what still stands in the form of a service that is switched off.
func want(o wire.NewSlot) wire.Slot {
	if !o.Own {
		return wire.Slot{}
	}
	return wire.Slot{Own: o.Own, Address: o.Address, Model: o.Model, Speaker: o.Speaker}
}

const tryFor = 25 * time.Second

// try asks each of the other services once, on a copy, before anything is kept.
func (v *Models) try(ctx context.Context, in map[string]wire.NewSlot, change func(*provider.Config)) *wire.NotTaken {
	v.mu.Lock()
	next := v.copied()
	v.mu.Unlock()
	if change != nil {
		change(&next)
	}
	keys := map[string]string{}
	for _, r := range roles {
		keys[r.name] = in[r.name].Key
	}
	c := v.client(provider.Ours().With(next), keys)
	ctx, cancel := context.WithTimeout(ctx, tryFor)
	defer cancel()
	picture, wav := sample()
	for _, r := range roles {
		if !in[r.name].Own {
			continue
		}
		if err := c.Try(ctx, r.places[len(r.places)-1], picture, wav); err != nil {
			why := wire.SlotProblem(provider.KindResponse)
			if e := (*provider.Error)(nil); errors.As(err, &e) {
				why = wire.SlotProblem(e.Kind)
			}
			return &wire.NotTaken{Role: r.name, Why: why}
		}
	}
	return nil
}

func (v *Models) keepKeys(in map[string]wire.NewSlot) (forgets bool, no *wire.NotTaken) {
	for _, r := range roles {
		store, o := v.Keys.For(r.name), in[r.name]
		var err error
		if !o.Own {
			err = store.Clear() // a key without a use is not kept
		} else if o.Key != "" {
			var where string
			where, err = store.Set(o.Key)
			forgets = forgets || where == "session"
		}
		if err != nil {
			return false, &wire.NotTaken{Role: r.name, Why: wire.NotSaved}
		}
	}
	return forgets, nil
}

// sample is a blue picture and a second of silence.
func sample() ([]byte, []byte) {
	m := image.NewRGBA(image.Rect(0, 0, 64, 64))
	draw.Draw(m, m.Bounds(), image.NewUniform(color.RGBA{40, 90, 200, 255}), image.Point{}, draw.Src)
	var b bytes.Buffer
	_ = jpeg.Encode(&b, m, nil)
	return b.Bytes(), sound.WAV(make([]byte, 32000), 16000)
}
