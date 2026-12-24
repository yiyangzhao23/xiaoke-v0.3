// Package spend counts what the player's own account is charged, at the
// price the service reports for each request, and holds her to the limit that
// the player has set for one hour. It has this one file; begin with Purse.
package spend

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

const keep = 31 // days

type item struct {
	At   time.Time `json:"at"`
	Cost float64   `json:"cost"`
}

// book is what File holds: sums and times, nothing about what was asked.
type book struct {
	Days map[string]float64 `json:"days"`
	Last []item             `json:"last"`
}

// Purse keeps one sum per day and the costs of the last hour in File, so that
// starting again does not begin a new hour.
type Purse struct {
	File   string
	Now    func() time.Time
	Cap    func() float64 // the most for one hour, or nil
	mu     sync.Mutex
	days   map[string]float64
	last   []item
	open   float64
	unsure bool // some request today never told its price
}

func (p *Purse) now() time.Time {
	if p.Now != nil {
		return p.Now()
	}
	return time.Now()
}

func (p *Purse) load() {
	if p.days != nil {
		return
	}
	p.days = map[string]float64{}
	if b, err := os.ReadFile(p.File); err == nil {
		var k book
		if json.Unmarshal(b, &k) == nil {
			p.days, p.last = k.Days, k.Last
		}
	}
	if p.days == nil {
		p.days = map[string]float64{}
	}
}

func day(t time.Time) string { return t.Format("2006-01-02") }

// Allow is asked before a request that costs at most this much. The function
// that it gives takes what it did cost, or that nobody knows.
func (p *Purse) Allow(_, _ string, most float64) (func(cost float64, known bool), error) {
	if !p.reserve(most) {
		return nil, provider.ErrBudget
	}
	var once sync.Once
	return func(cost float64, known bool) {
		once.Do(func() {
			if !known {
				cost = most
			}
			p.add(cost, known)
			p.release(most) // last, so that the limit never looks further off than it is
		})
	}, nil
}

// reserve keeps room under the hour's limit for one request.
func (p *Purse) reserve(most float64) bool {
	hour := p.Sum().Hour
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.Cap != nil && hour+p.open+most > p.Cap() {
		return false
	}
	p.open += most
	return true
}

func (p *Purse) release(most float64) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.open -= most
}

func (p *Purse) add(cost float64, known bool) {
	if cost == 0 {
		return
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	p.load()
	now := p.now()
	p.days[day(now)] += cost
	p.unsure = p.unsure || !known
	p.last = append(p.last, item{now, cost})
	for d := range p.days {
		if d < day(now.AddDate(0, 0, -keep)) {
			delete(p.days, d)
		}
	}
	// A sum that cannot be written is still right until she is closed.
	p.recent(now)
	b, _ := json.Marshal(book{p.days, p.last})
	if os.MkdirAll(filepath.Dir(p.File), 0o700) == nil && os.WriteFile(p.File+".part", b, 0o600) == nil {
		_ = os.Rename(p.File+".part", p.File)
	}
}

// Sum is what has been spent in the last hour and today.
func (p *Purse) Sum() wire.Spent {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.load()
	now := p.now()
	s := wire.Spent{Today: p.days[day(now)], Unsure: p.unsure}
	p.recent(now)
	for _, i := range p.last {
		s.Hour += i.Cost
	}
	return s
}

// recent drops what is older than an hour. A time ahead of the clock, after
// the clock was set back, still counts.
func (p *Purse) recent(now time.Time) {
	rest := p.last[:0]
	for _, i := range p.last {
		if now.Sub(i.At) < time.Hour {
			rest = append(rest, i)
		}
	}
	p.last = rest
}
