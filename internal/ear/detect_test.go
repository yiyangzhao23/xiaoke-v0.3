package ear

import (
	"encoding/binary"
	"math/rand/v2"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

// With EAR_LIBRARIES and EAR_RECORDINGS (WAV files, all at one rate) this runs the
// real detector over a quiet stretch, bangs, each recording and a pause.
func TestRealDetector(t *testing.T) {
	if os.Getenv("EAR_LIBRARIES") == "" {
		t.Skip("no libraries given")
	}
	files, _ := filepath.Glob(os.Getenv("EAR_RECORDINGS"))
	if len(files) == 0 {
		t.Fatal("no recordings")
	}
	first, err := os.ReadFile(files[0])
	if err != nil {
		t.Fatal(err)
	}
	rate := int(binary.LittleEndian.Uint32(first[24:]))
	packet := rate / 25 // 40 ms
	d := &Detector{Command: func() *exec.Cmd {
		c := exec.Command(os.Args[0])
		c.Env = append(os.Environ(), "EAR_CHILD=detector")
		return c
	}}
	defer d.Close()
	var spent, slowest time.Duration
	pieces := 0
	// run returns the times, in ms, at which speech began and ended.
	run := func(sound []int16) (on, off []int) {
		was := false
		for i := 0; i+packet <= len(sound); i += packet {
			pcm := make([]byte, 0, 2*packet)
			for _, v := range sound[i : i+packet] {
				pcm = binary.LittleEndian.AppendUint16(pcm, uint16(v))
			}
			begun := time.Now()
			is, err := d.Speaking(rate, pcm)
			if err != nil {
				t.Fatal(err)
			}
			took := time.Since(begun)
			if spent, pieces = spent+took, pieces+1; pieces > 1 {
				slowest = max(slowest, took)
			}
			if is != was {
				if at := (i + packet) * 1000 / rate; is {
					on = append(on, at)
				} else {
					off = append(off, at)
				}
				was = is
			}
		}
		return
	}
	noise := func(seconds float64, loud int) []int16 {
		s := make([]int16, int(seconds*float64(rate)))
		for i := range s {
			s[i] = int16(rand.IntN(2*loud) - loud)
		}
		return s
	}
	bangs := noise(4, 60)
	for _, at := range []int{1, 2, 3} {
		copy(bangs[at*rate:], noise(0.08, 20000))
	}
	if on, _ := run(bangs); len(on) != 0 {
		t.Error("three bangs passed as speech: ", on)
	}
	for _, f := range files {
		wav, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		said := make([]int16, (len(wav)-44)/2)
		for i := range said {
			said[i] = int16(binary.LittleEndian.Uint16(wav[44+2*i:]))
		}
		on, off := run(append(append(noise(1, 60), said...), noise(1.5, 60)...))
		t.Logf("%s, %d ms long from 1000: began %v ended %v", filepath.Base(f), len(said)*1000/rate, on, off)
		if len(on) == 0 || len(on) != len(off) {
			t.Error("missed ", f)
		}
	}
	t.Logf("%d pieces of 40 ms: %.2f ms each, slowest %.1f", pieces, float64(spent.Microseconds())/1000/float64(pieces), float64(slowest.Microseconds())/1000)
}
