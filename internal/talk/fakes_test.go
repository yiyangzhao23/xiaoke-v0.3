package talk

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"

	"xiaoke/internal/mind"
	"xiaoke/internal/provider"
	"xiaoke/internal/tool"
)

// fakeProviders are her ears, her voice and her minds, and say what they are told.
type fakeProviders struct {
	speakErr func(text string) error
	mu       sync.Mutex
	reply    []string // chat deltas
	asr      string
	asrErr   error
	asrs     []string // per-call transcripts, used in order when set
	asrDelay time.Duration
	asrLens  []int // samples per ASR request
	inflight int
	maxIn    int
	samples  int
	speaks   []string
	chats    []asking
	calls    []provider.Call                 // what the seeing mind does first, once a turn
	think    func(ctx context.Context) error // before the seeing mind answers
	hold     chan struct{}                   // blocks TTS until closed, if set
	gap      chan struct{}                   // blocks TTS after its first PCM until closed, if set
	tail     chan struct{}                   // blocks TTS after its last PCM until closed, if set
}

// asking is one request that a model got.
type asking struct {
	see      bool
	messages string // all of it, as text
	last     string // of the last one, who it is from
	pictures int
}

// minds are stand-ins that write f.reply. Words with 看 or 点 need the window.
func (f *fakeProviders) minds() Minds {
	model := func(see bool) mind.Model {
		return mind.Model{Name: func() string { return fmt.Sprint("see ", see) }, Ask: func(ctx context.Context, _ string, messages []any, _ []tool.Tool, on provider.Heard) (provider.Reply, error) {
			b, _ := json.Marshal(messages)
			last, _ := messages[len(messages)-1].(map[string]any)
			q := asking{see: see, messages: string(b), last: last["role"].(string), pictures: strings.Count(string(b), "image_url\":{")}
			f.mu.Lock()
			f.chats = append(f.chats, q)
			reply, calls, think := f.reply, f.calls, f.think
			f.mu.Unlock()
			if see && calls != nil && q.last != "tool" {
				return provider.Reply{Calls: calls, Message: map[string]any{"role": "assistant"}}, nil
			}
			if see && think != nil {
				if err := think(ctx); err != nil {
					return provider.Reply{}, err
				}
			}
			for _, d := range reply {
				if ctx.Err() != nil {
					return provider.Reply{}, ctx.Err()
				}
				on.Text(d)
			}
			text := strings.Join(reply, "")
			return provider.Reply{Text: text, Message: map[string]any{"role": "assistant", "content": text}}, nil
		}}
	}
	return Minds{Quick: model(false), See: model(true), Attention: func(_ context.Context, known, words string, _ ...mind.Matter) (provider.Decision, error) {
		if strings.ContainsAny(words, "看点停") {
			yes := provider.Answer{P: 1, Yes: true}
			return provider.Decision{Answers: map[string]provider.Answer{mind.Needs: yes, mind.Halts: yes}}, nil
		}
		return provider.Decision{}, nil
	}}
}
func (f *fakeProviders) Transcribe(ctx context.Context, wav []byte) (string, error) {
	if string(wav[:4]) != "RIFF" || binary.LittleEndian.Uint32(wav[24:]) != 16000 {
		return "", errors.New("bad wav")
	}
	f.mu.Lock()
	f.inflight++
	f.maxIn = max(f.maxIn, f.inflight)
	f.asrLens = append(f.asrLens, (len(wav)-44)/2)
	text := f.asr
	if len(f.asrs) > 0 {
		text, f.asrs = f.asrs[0], f.asrs[1:]
	}
	delay := f.asrDelay
	f.mu.Unlock()
	time.Sleep(delay)
	f.mu.Lock()
	f.inflight--
	f.mu.Unlock()
	return text, f.asrErr
}
func (f *fakeProviders) Speak(ctx context.Context, text string, pcm func([]int16)) error {
	f.mu.Lock()
	f.speaks = append(f.speaks, text)
	hold, wrong := f.hold, f.speakErr
	f.mu.Unlock()
	if wrong != nil {
		if err := wrong(text); err != nil {
			return err
		}
	}
	if hold != nil {
		select {
		case <-hold:
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	// Real synthesis takes far longer than the page's acknowledgement.
	time.Sleep(20 * time.Millisecond)
	n := f.samples
	if n == 0 {
		n = 480
	}
	pcm(make([]int16, n/2))
	f.mu.Lock()
	gap := f.gap
	f.mu.Unlock()
	if gap != nil {
		select {
		case <-gap:
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	pcm(make([]int16, n-n/2))
	f.mu.Lock()
	tail := f.tail
	f.mu.Unlock()
	if tail != nil {
		select {
		case <-tail:
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	return nil
}
