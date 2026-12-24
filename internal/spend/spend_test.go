package spend

import (
	"errors"
	"math"
	"path/filepath"
	"testing"
	"time"

	"xiaoke/internal/provider"
)

func TestPurse(t *testing.T) {
	at := time.Date(2026, 12, 22, 10, 0, 0, 0, time.Local)
	file := filepath.Join(t.TempDir(), "x", "spend.json")
	p := &Purse{File: file, Now: func() time.Time { return at }}
	pay := func(cost float64, known bool) {
		settle, err := p.Allow("", "m", 0.02)
		if err != nil {
			t.Fatal(err)
		}
		settle(cost, known)
		settle(5, true) // only the first word counts
	}
	near := func(a, b float64) bool { return math.Abs(a-b) < 1e-9 }
	pay(0.004, true)
	pay(0, true) // refused by the service: free
	if s := p.Sum(); !near(s.Hour, 0.004) || s.Unsure {
		t.Fatal(s)
	}
	at = at.Add(2 * time.Hour)
	pay(0, false)
	if s := p.Sum(); !near(s.Hour, 0.02) || !near(s.Today, 0.024) || !s.Unsure {
		t.Fatal(s)
	}
	again := &Purse{File: file, Now: p.Now}
	if s := again.Sum(); !near(s.Today, 0.024) {
		t.Fatal("lost on restart", s)
	}
	at = at.AddDate(0, 0, 1)
	if s := again.Sum(); s.Today != 0 {
		t.Fatal(s)
	}
}

func TestTheHourHasALimit(t *testing.T) {
	at := time.Date(2026, 12, 22, 10, 0, 0, 0, time.Local)
	most := 0.05
	p := &Purse{File: filepath.Join(t.TempDir(), "s"), Now: func() time.Time { return at }, Cap: func() float64 { return most }}
	a, err := p.Allow("", "m", 0.02)
	b, err2 := p.Allow("", "m", 0.02)
	if err != nil || err2 != nil {
		t.Fatal(err, err2)
	}
	// Two requests are under way: a third could go over the limit.
	if _, err := p.Allow("", "m", 0.02); !errors.Is(err, provider.ErrBudget) {
		t.Fatal("went over the limit:", err)
	}
	a(0.001, true)
	b(0.045, true)
	if _, err := p.Allow("", "m", 0.02); err == nil {
		t.Fatal("went on at the limit")
	}
	// Quitting and starting again does not begin a new hour.
	again := &Purse{File: p.File, Now: p.Now, Cap: p.Cap}
	if _, err := again.Allow("", "m", 0.02); !errors.Is(err, provider.ErrBudget) {
		t.Fatal("a restart lifted the limit:", err)
	}
	most = 1 // the player raises it
	if c, err := p.Allow("", "m", 0.02); err != nil {
		t.Fatal(err)
	} else {
		c(0, true)
	}
	most = 0.05
	at = at.Add(time.Hour)
	if _, err := p.Allow("", "m", 0.02); err != nil {
		t.Fatal("an hour later:", err)
	}
}
