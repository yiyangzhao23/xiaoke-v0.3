// Letting go of what is pressed when this program dies.

package act

import (
	"bufio"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"time"
)

// keeper is a second, small process of our own. It knows what is pressed at
// the moment, and lets go of it if we are gone: killed, crashed, or ended
// together with the driver because the Terminal window was closed.
type keeper struct {
	cmd *exec.Cmd
	in  io.WriteCloser
}

// pressed is what the keeper is told before anything goes down, and again,
// empty, when it is up.
type pressed struct {
	Button bool     `json:"button,omitempty"`
	Keys   []string `json:"keys,omitempty"`
	Driver int      `json:"driver,omitempty"` // it would go on without us
}

const keeping = "XIAOKE_KEEPER"

// Any program with this package can be started as its own keeper.
func init() {
	if os.Getenv(keeping) != "" {
		keep(os.Stdin, os.Stdout, newOwn())
		os.Exit(0)
	}
}

// keep reads until we are gone, and then lets go.
func keep(in io.Reader, out io.Writer, own events) {
	if own == nil {
		return
	}
	io.WriteString(out, "ready\n")
	var now pressed
	for s := bufio.NewScanner(in); s.Scan(); {
		now = pressed{}
		_ = json.Unmarshal(s.Bytes(), &now)
	}
	if !now.Button && len(now.Keys) == 0 {
		return
	}
	if now.Driver > 0 {
		if p, err := os.FindProcess(now.Driver); err == nil {
			p.Kill()
		}
	}
	// Twice: what an ended driver had already sent may arrive after the first.
	for range 2 {
		if now.Button {
			own.letGo()
		}
		for _, k := range now.Keys {
			own.key(k, false)
		}
		time.Sleep(50 * time.Millisecond)
	}
}

func newKeeper() (*keeper, error) {
	path, err := os.Executable()
	if err != nil {
		return nil, err
	}
	cmd := exec.Command(path)
	cmd.Env = append(os.Environ(), keeping+"=1")
	ownSession(cmd)
	in, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}
	if err := cmd.Start(); err != nil {
		return nil, err
	}
	k := &keeper{cmd, in}
	late := time.AfterFunc(stuck, func() { cmd.Process.Kill() })
	defer late.Stop()
	if line, _ := bufio.NewReader(out).ReadString('\n'); line != "ready\n" {
		k.end()
		return nil, errors.New("nobody to let go for us")
	}
	return k, nil
}

func (k *keeper) end() {
	k.in.Close()
	k.cmd.Wait()
}

func (k *keeper) tell(p pressed) error {
	b, err := json.Marshal(p)
	if err == nil {
		_, err = k.in.Write(append(b, '\n'))
	}
	return err
}

// kept tells the keeper what is about to be pressed. Without a keeper it is
// not pressed. The caller calls up when everything has been let go.
func (d *Driver) kept(p pressed) (up func(), err error) {
	d.keepMu.Lock()
	defer d.keepMu.Unlock()
	for range 2 { // it may have died since the last time
		if d.keep == nil {
			if d.keep, err = newKeeper(); err != nil {
				return nil, errors.Join(ErrCannot, err)
			}
		}
		if err = d.keep.tell(p); err == nil {
			return func() {
				d.keepMu.Lock()
				defer d.keepMu.Unlock()
				if d.keep != nil {
					d.keep.tell(pressed{})
				}
			}, nil
		}
		d.keep.end()
		d.keep = nil
	}
	return nil, errors.Join(ErrCannot, err)
}

// pid is the driver's, which is started if need be.
func (d *Driver) pid() (int, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.run == nil {
		if err := d.start(); err != nil {
			return 0, err
		}
	}
	return d.run.cmd.Process.Pid, nil
}
