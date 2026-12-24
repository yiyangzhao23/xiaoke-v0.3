// Whether somebody is speaking, as the rest of the program asks it. The child
// process does the work: see serve_detect.go.

package ear

import (
	"bufio"
	"encoding/binary"
	"errors"
	"io"
	"os/exec"
	"sync"
	"time"
)

// Detector tells speech from other sound, in a child process of its own.
type Detector struct {
	Command func() *exec.Cmd // makes the child; it must run ServeDetector

	mu  sync.Mutex
	cmd *exec.Cmd
	in  io.WriteCloser
	out *bufio.Reader
	at  float64 // where the next 16 kHz sample falls in the next piece
}

// Speaking takes the next piece of sound, at most a second of mono PCM16,
// and reports whether somebody is speaking at its end.
func (d *Detector) Speaking(rate int, pcm []byte) (bool, error) {
	if rate < 16000 || rate > 48000 || len(pcm) > 2*rate || len(pcm)%2 != 0 {
		return false, errors.New("bad sound")
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.cmd == nil {
		cmd := d.Command()
		in, err := cmd.StdinPipe()
		if err != nil {
			return false, err
		}
		out, err := cmd.StdoutPipe()
		if err != nil {
			return false, err
		}
		if err := cmd.Start(); err != nil {
			return false, err
		}
		d.cmd, d.in, d.out, d.at = cmd, in, bufio.NewReader(out), 0
	}
	stuck := time.AfterFunc(10*time.Second, func() { d.cmd.Process.Kill() })
	defer stuck.Stop()
	small := d.resample(rate, pcm)
	_, err := d.in.Write(append(binary.LittleEndian.AppendUint32(nil, uint32(len(small))), small...))
	var said byte
	if err == nil {
		said, err = d.out.ReadByte()
	}
	if err != nil {
		d.stop()
		return false, errors.New("the speech detector stopped")
	}
	return said == 1, nil
}

// resample averages over each 16 kHz sample's span, enough for telling
// speech from noise.
func (d *Detector) resample(rate int, pcm []byte) []byte {
	step, n := float64(rate)/16000, len(pcm)/2
	out := make([]byte, 0, len(pcm)*16000/rate+2)
	for ; d.at < float64(n); d.at += step {
		from, to := int(d.at), min(n, max(int(d.at)+1, int(d.at+step)))
		sum := 0
		for i := from; i < to; i++ {
			sum += int(int16(binary.LittleEndian.Uint16(pcm[2*i:])))
		}
		out = binary.LittleEndian.AppendUint16(out, uint16(int16(sum/(to-from))))
	}
	d.at -= float64(n)
	return out
}

// Close ends the child. More sound starts a new one.
func (d *Detector) Close() {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.stop()
}

func (d *Detector) stop() {
	if d.cmd == nil {
		return
	}
	d.in.Close()
	kill := time.AfterFunc(time.Second, func() { d.cmd.Process.Kill() })
	d.cmd.Wait()
	kill.Stop()
	d.cmd = nil
}
