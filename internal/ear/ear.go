// The recognizer as the rest of the program uses it. The child process does the
// work: see serve.go.

package ear

import (
	"bufio"
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"os/exec"
	"regexp"
	"strings"
	"sync"
	"time"
)

// Ear is the parent's side.
type Ear struct {
	// Command makes the child; it must run Serve.
	Command func() *exec.Cmd
	Began   func(pid int) // told of each new child, or nil

	mu     sync.Mutex // one request at a time
	cmd    *exec.Cmd
	in     io.WriteCloser
	out    *json.Decoder
	unable error
	closed bool
}

// ErrUnable: the recognizer cannot run on this computer. The sound is then
// not sent anywhere else instead.
var ErrUnable = errors.New("the recognizer cannot run on this computer")

// Start loads the recognizer. It is safe to call again.
func (e *Ear) Start() error {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.start()
}

func (e *Ear) start() error {
	if e.closed {
		return errors.New("closed")
	}
	if e.unable != nil {
		return e.unable
	}
	if e.cmd != nil {
		return nil
	}
	cmd := e.Command()
	in, err := cmd.StdinPipe()
	if err != nil {
		return err
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	if err := cmd.Start(); err != nil {
		e.unable = errors.Join(ErrUnable, err)
		return e.unable
	}
	e.cmd, e.in, e.out = cmd, in, json.NewDecoder(bufio.NewReader(out))
	if e.Began != nil {
		e.Began(cmd.Process.Pid)
	}
	late := time.AfterFunc(time.Minute, func() { cmd.Process.Kill() })
	defer late.Stop()
	var a answer
	if err := e.out.Decode(&a); err != nil || !a.Ready {
		if err == nil {
			err = errors.New(a.Err)
		}
		e.drop()
		e.unable = errors.Join(ErrUnable, err)
		return e.unable
	}
	return nil
}

// drop ends the child. The next request starts a new one.
func (e *Ear) drop() {
	if e.cmd == nil {
		return
	}
	e.in.Close()
	kill := time.AfterFunc(time.Second, func() { e.cmd.Process.Kill() })
	e.cmd.Wait()
	kill.Stop()
	e.cmd = nil
}

// Unable is why the recognizer cannot run here, or nil. It does not wait
// for a recognizer that is busy or loading.
func (e *Ear) Unable() error {
	if !e.mu.TryLock() {
		return nil
	}
	defer e.mu.Unlock()
	return e.unable
}

// Close ends the child for good.
func (e *Ear) Close() {
	e.mu.Lock()
	e.closed = true
	e.drop()
	e.mu.Unlock()
}

// Hear returns what was said in mono PCM16. Words are names that may well
// come up; a recognizer that cannot expect words does without them. When ctx
// ends it returns at once and the answer still under way is thrown away.
func (e *Ear) Hear(ctx context.Context, rate int, pcm []byte, words []string) (string, error) {
	type result struct {
		text string
		err  error
	}
	done := make(chan result, 1)
	go func() {
		text, err := e.hear(ctx, rate, pcm, strings.Join(words, "\n"))
		done <- result{text, err}
	}()
	select {
	case r := <-done:
		return r.text, r.err
	case <-ctx.Done():
		return "", ctx.Err()
	}
}

// marks are the recognizer's own notes, such as <|nospeech|> for a silence.
var marks = regexp.MustCompile(`<\|[^|]*\|>`)

func (e *Ear) hear(ctx context.Context, rate int, pcm []byte, words string) (string, error) {
	if len(pcm) > maxSound || len(words) > maxWords || len(pcm)%2 != 0 || rate < 8000 || rate > 48000 {
		return "", errors.New("bad sound")
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	if ctx.Err() != nil {
		return "", ctx.Err()
	}
	if err := e.start(); err != nil {
		return "", err
	}
	stuck := time.AfterFunc(20*time.Second, func() { e.cmd.Process.Kill() })
	defer stuck.Stop()
	head := binary.LittleEndian.AppendUint32(nil, uint32(rate))
	head = binary.LittleEndian.AppendUint32(head, uint32(len(pcm)))
	head = binary.LittleEndian.AppendUint32(head, uint32(len(words)))
	_, err := e.in.Write(append(append(head, pcm...), words...))
	var a answer
	if err == nil {
		err = e.out.Decode(&a)
	}
	if err != nil {
		e.drop()
		return "", errors.New("the recognizer stopped")
	}
	if a.Err != "" {
		return "", errors.New(a.Err)
	}
	return strings.TrimSpace(marks.ReplaceAllString(a.Text, "")), nil
}
