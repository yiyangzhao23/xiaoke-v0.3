// The driver's process: starting it, asking it, ending it when it hangs.

package act

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"time"
)

const (
	grace = 250 * time.Millisecond // for a click under way to let go of the button
	stuck = 10 * time.Second       // so long an answer may take
)

// child is the driver's process. It is asked in JSON lines.
type child struct {
	cmd  *exec.Cmd
	in   io.WriteCloser
	out  *bufio.Reader
	next int
}

func (d *Driver) start() error {
	cmd := exec.Command(d.Path, "mcp", "--embedded", "--direct", "--legacy-mcp")
	cmd.Env = append(os.Environ(), "CUA_DRIVER_RS_TELEMETRY_ENABLED=0", "CUA_DRIVER_RS_UPDATE_CHECK=0")
	in, err := cmd.StdinPipe()
	if err != nil {
		return err
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	c := &child{cmd: cmd, in: in, out: bufio.NewReaderSize(out, 1<<20)}
	late := time.AfterFunc(stuck, func() { cmd.Process.Kill() })
	defer late.Stop()
	_, err = c.ask("initialize", map[string]any{"protocolVersion": "2025-06-18", "capabilities": map[string]any{},
		"clientInfo": map[string]any{"name": "xiaoke", "version": "0"}})
	if err == nil {
		_, err = io.WriteString(in, `{"jsonrpc":"2.0","method":"notifications/initialized"}`+"\n")
	}
	if err == nil {
		// No second pointer of its own drawn over the game.
		_, err = c.ask("tools/call", map[string]any{"name": "set_agent_cursor_enabled", "arguments": map[string]any{"enabled": false}})
	}
	if err != nil {
		c.end()
		return err
	}
	d.run = c
	return nil
}

func (c *child) end() {
	c.in.Close()
	c.cmd.Process.Kill()
	c.cmd.Wait()
}

type reply struct {
	Error   json.RawMessage `json:"error"`
	ID      int             `json:"id"`
	Content struct {
		Bad     bool            `json:"isError"`
		Data    json.RawMessage `json:"structuredContent"`
		Content []struct {
			Type, Text, Data string
		} `json:"content"`
	} `json:"result"`
}

func (c *child) ask(method string, params any) (*reply, error) {
	c.next++
	b, err := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": c.next, "method": method, "params": params})
	if err != nil {
		return nil, err
	}
	if _, err := c.in.Write(append(b, '\n')); err != nil {
		return nil, err
	}
	for {
		line, err := c.out.ReadBytes('\n')
		if err != nil {
			return nil, err
		}
		var r reply
		if json.Unmarshal(line, &r) != nil || r.ID != c.next {
			continue
		}
		if len(r.Error) > 0 {
			return nil, fmt.Errorf("driver: %s", r.Error)
		}
		return &r, nil
	}
}

// call asks for one thing. Once ctx is done the child gets a moment to
// finish, then it is ended; the next call starts a new one.
func (d *Driver) call(ctx context.Context, tool string, args map[string]any, into any) (*reply, error) {
	return d.within(ctx, grace, tool, args, into)
}

// callNow gives it no moment to finish: what it is doing takes long, and we
// clean up behind it.
func (d *Driver) callNow(ctx context.Context, tool string, args map[string]any) (*reply, error) {
	return d.within(ctx, 0, tool, args, nil)
}

func (d *Driver) within(ctx context.Context, grace time.Duration, tool string, args map[string]any, into any) (*reply, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if d.run == nil {
		if err := d.start(); err != nil {
			return nil, err
		}
	}
	c := d.run
	done := make(chan struct{})
	watched := make(chan struct{})
	go func() {
		defer close(watched)
		late := time.NewTimer(stuck)
		defer late.Stop()
		select {
		case <-done:
			return
		case <-late.C:
		case <-ctx.Done():
			select {
			case <-done:
				return
			case <-time.After(grace):
			}
		}
		c.cmd.Process.Kill()
	}()
	r, err := c.ask("tools/call", map[string]any{"name": tool, "arguments": args})
	close(done)
	<-watched
	if err != nil {
		c.end()
		d.run = nil
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		return nil, err
	}
	if r.Content.Bad {
		text := ""
		for _, p := range r.Content.Content {
			text += p.Text
		}
		return nil, fmt.Errorf("%s: %s", tool, text)
	}
	if into != nil {
		if err := json.Unmarshal(r.Content.Data, into); err != nil {
			return nil, fmt.Errorf("%s: %w", tool, err)
		}
	}
	return r, nil
}

// Close ends the child and the keeper, if there are any.
func (d *Driver) Close() {
	d.keepMu.Lock()
	if d.keep != nil {
		d.keep.end()
		d.keep = nil
	}
	d.keepMu.Unlock()
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.run != nil {
		d.run.end()
		d.run = nil
	}
}
