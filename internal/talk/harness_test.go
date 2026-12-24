package talk

import (
	"context"
	"encoding/binary"
	"math"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"xiaoke/internal/talk/lines"
	"xiaoke/internal/wire"
)

// page is a scripted client: it records messages and answers like the UI.
type page struct {
	mu     sync.Mutex
	blind  bool // the test answers for a picture itself
	msgs   []wire.Message
	pcm    map[int]int // samples received per clause
	in     chan Inbound
	notify chan struct{}
}

func (p *page) Say(m wire.Message) error {
	p.mu.Lock()
	p.msgs = append(p.msgs, m)
	if look, ok := m.(wire.Look); ok && !p.blind {
		// The page sends a picture as soon as it is asked for one.
		p.in <- asked(look.ID, shot(90))
	}
	p.mu.Unlock()
	select {
	case p.notify <- struct{}{}:
	default:
	}
	return nil
}

func (p *page) Binary(b []byte) error {
	_, b, _ = wire.Number(b)
	clause, pcm, _ := wire.Number(b)
	p.mu.Lock()
	p.pcm[int(clause)] += len(pcm) / 2
	p.mu.Unlock()
	return nil
}

// raw is something that is no JSON, behind its number.
func raw(n uint32, b []byte) Inbound {
	return Inbound{Raw: append(binary.LittleEndian.AppendUint32(nil, n), b...)}
}

// asked is the picture for a Look.
func asked(id int, pic []byte) Inbound {
	return raw(wire.AskedPicture, append(binary.LittleEndian.AppendUint32(nil, uint32(id)), pic...))
}

// wait returns the first message of a type at or after index from.
func wait[M wire.Message](t *testing.T, h *harness, from *int) M {
	t.Helper()
	p := h.page
	deadline := time.After(10 * time.Second) // a busy computer is no fault
	for {
		p.mu.Lock()
		for ; *from < len(p.msgs); *from++ {
			if m, ok := p.msgs[*from].(M); ok {
				*from++
				p.mu.Unlock()
				return m
			}
		}
		p.mu.Unlock()
		select {
		case <-p.notify:
		case <-time.After(20 * time.Millisecond):
		case <-deadline:
			var m M
			t.Fatalf("no %s in %v", m.Kind(), p.all())
		}
	}
}

// all is every message so far.
func (p *page) all() []wire.Message {
	p.mu.Lock()
	defer p.mu.Unlock()
	return slices.Clone(p.msgs)
}

// count says how many messages of a type there were so far.
func count[M wire.Message](p *page) int {
	n := 0
	for _, m := range p.all() {
		if _, ok := m.(M); ok {
			n++
		}
	}
	return n
}

func (p *page) types() string {
	var s []string
	for _, m := range p.all() {
		if k := m.Kind(); k != "state" && k != "clause" {
			s = append(s, k)
		}
	}
	return strings.Join(s, ",")
}

type harness struct {
	*page
	f      *fakeProviders
	opened []string
	traces []map[string]any
	mu     sync.Mutex
	cancel context.CancelFunc
	done   chan struct{}
}

func start(t *testing.T, f *fakeProviders, opts ...func(*Conversation)) *harness {
	h := startWith(t, f, f.minds(), opts...)
	h.f = f
	return h
}

func startWith(t *testing.T, providers lines.Providers, minds Minds, opts ...func(*Conversation)) *harness {
	p := &page{pcm: map[int]int{}, in: make(chan Inbound, 64), notify: make(chan struct{}, 1)}
	h := &harness{page: p, done: make(chan struct{})}
	c := &Conversation{Out: p, Parts: Parts{Providers: providers, Minds: minds,
		Open: func(_ context.Context, url string) error {
			h.mu.Lock()
			h.opened = append(h.opened, url)
			h.mu.Unlock()
			return nil
		},
		Trace: func(r map[string]any) {
			if r["turn"] != nil {
				h.mu.Lock()
				h.traces = append(h.traces, r)
				h.mu.Unlock()
			}
		}}}
	for _, o := range opts {
		o(c)
	}
	ctx, cancel := context.WithCancel(t.Context())
	h.cancel = cancel
	go func() { c.Run(ctx, p.in); close(h.done) }()
	t.Cleanup(func() { cancel(); <-h.done })
	return h
}

func (h *harness) msg(m wire.Message) { h.in <- Inbound{Msg: m} }

// speak plays every clause of the turn to the end, acknowledging control.
func (h *harness) speak(t *testing.T, n int, from *int) wire.Done {
	t.Helper()
	heard := func(clause, samples int) {
		h.msg(wire.Cursor{Turn: n, Clause: clause, Samples: samples})
	}
	for deadline := time.Now().Add(10 * time.Second); ; {
		if time.Now().After(deadline) {
			t.Fatalf("turn %d never finished: %s", n, h.types())
		}
		all := h.all()
		if *from >= len(all) {
			select {
			case <-h.notify:
			case <-time.After(20 * time.Millisecond):
			}
			continue
		}
		next := all[*from]
		*from++
		switch m := next.(type) {
		case wire.Play:
			if m.Turn != n {
				continue
			}
			h.msg(wire.Audible{Turn: n})
			// A streaming clause ends only once its length is known.
			if m.Samples != wire.Live {
				heard(m.Clause, m.Samples)
			}
		case wire.Length:
			if m.Turn == n {
				heard(m.Clause, m.Samples)
			}
		case wire.Done:
			if m.Turn == n {
				return m
			}
		}
	}
}

func audioTurn(h *harness, n int) {
	h.msg(wire.Talk{Turn: n, Rate: 16000})
	h.in <- raw(uint32(n), tone(nil, 1000, 0.3))
	h.msg(wire.Endpoint{Turn: n})
}

// packets sends audio as the page does, in 40 ms packets.
func packets(h *harness, n int, audio []byte) {
	for i := 0; i < len(audio); i += 2 * 640 {
		h.in <- raw(uint32(n), audio[i:min(len(audio), i+2*640)])
	}
}

// tone writes ms of a 200 Hz tone at amplitude a (0 is silence) at 16 kHz.
func tone(pcm []byte, ms int, a float64) []byte {
	n := 16 * ms
	for i := 0; i < n; i++ {
		v := int16(a * 32767 * math.Sin(2*math.Pi*200*float64(i)/16000))
		pcm = binary.LittleEndian.AppendUint16(pcm, uint16(v))
	}
	return pcm
}
