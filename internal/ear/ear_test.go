package ear

import (
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// The test binary plays the child: a stand-in that answers with the length
// of the sound, or the real recognizer when its files are given.
func TestMain(m *testing.M) {
	switch os.Getenv("EAR_CHILD") {
	case "real":
		if Serve(os.Getenv("EAR_LIBRARIES"), os.Getenv("EAR_MODEL"), filepath.Base(os.Getenv("EAR_MODEL")), os.Stdin, os.Stdout) != nil {
			os.Exit(1)
		}
		return
	case "detector":
		if ServeDetector(os.Getenv("EAR_LIBRARIES"), os.Stdin, os.Stdout) != nil {
			os.Exit(1)
		}
		return
	case "stand-in":
		fmt.Println(`{"ready":true}`)
		head := make([]byte, 12)
		for {
			if _, err := os.Stdin.Read(head); err != nil {
				return
			}
			n := binary.LittleEndian.Uint32(head[4:])
			words := make([]byte, binary.LittleEndian.Uint32(head[8:]))
			pcm := make([]byte, n)
			for got := 0; got < int(n); {
				k, err := os.Stdin.Read(pcm[got:])
				if err != nil {
					return
				}
				got += k
			}
			if _, err := io.ReadFull(os.Stdin, words); err != nil {
				return
			}
			switch n {
			case 2:
				os.Exit(3) // a crash
			case 4:
				time.Sleep(300 * time.Millisecond)
			}
			fmt.Printf("{\"text\":\"%d%s\"}\n", n, strings.ReplaceAll(string(words), "\n", " "))
		}
	case "cannot":
		fmt.Println(`{"err":"no"}`)
		os.Exit(1)
	}
	os.Exit(m.Run())
}

func child(t *testing.T, kind string) *Ear {
	e := &Ear{Command: func() *exec.Cmd {
		c := exec.Command(os.Args[0])
		c.Env = append(os.Environ(), "EAR_CHILD="+kind)
		return c
	}}
	t.Cleanup(e.Close)
	return e
}

func TestEarSurvivesACrashAndAStop(t *testing.T) {
	e, ctx := child(t, "stand-in"), context.Background()
	if _, err := e.Hear(ctx, 16000, make([]byte, 2), nil); err == nil {
		t.Fatal("a crash passed as an answer")
	}
	if text, err := e.Hear(ctx, 16000, make([]byte, 100), []string{"圆圈舞", "太空步"}); err != nil || text != "100圆圈舞 太空步" {
		t.Fatal("no new child after a crash: ", text, err)
	}
	short, cancel := context.WithTimeout(ctx, 50*time.Millisecond)
	defer cancel()
	begun := time.Now()
	if _, err := e.Hear(short, 16000, make([]byte, 4), nil); !errors.Is(err, context.DeadlineExceeded) || time.Since(begun) > 200*time.Millisecond {
		t.Fatal("stop did not stop: ", err, time.Since(begun))
	}
	// The abandoned answer must not be taken for the next one.
	if text, err := e.Hear(ctx, 16000, make([]byte, 6), nil); err != nil || text != "6" {
		t.Fatal(text, err)
	}
}

func TestEarEndsWithItsParent(t *testing.T) {
	e := child(t, "stand-in")
	if err := e.Start(); err != nil {
		t.Fatal(err)
	}
	process := e.cmd
	e.Close()
	if process.ProcessState == nil || !process.ProcessState.Exited() {
		t.Fatal("the child is still there")
	}
	if err := e.Start(); err == nil {
		t.Fatal("started after Close")
	}
}

func TestEarThatCannotRunSaysSo(t *testing.T) {
	if _, err := child(t, "cannot").Hear(context.Background(), 16000, make([]byte, 100), nil); !errors.Is(err, ErrUnable) {
		t.Fatal(err)
	}
	missing := &Ear{Command: func() *exec.Cmd { return exec.Command(filepath.Join(t.TempDir(), "nothing")) }}
	if err := missing.Start(); !errors.Is(err, ErrUnable) {
		t.Fatal(err)
	}
}

// With EAR_LIBRARIES, EAR_MODEL (a folder with a recognizer's name) and EAR_RECORDINGS (WAV files, 44-byte
// headers) this prints what the real recognizer hears, for reading.
func TestRealRecognizer(t *testing.T) {
	if os.Getenv("EAR_MODEL") == "" {
		t.Skip("no recognizer files given")
	}
	e := child(t, "real")
	begun := time.Now()
	if err := e.Start(); err != nil {
		t.Fatal(err)
	}
	t.Logf("loaded in %d ms", time.Since(begun).Milliseconds())
	usage := func(when string) {
		data, _ := os.ReadFile(fmt.Sprintf("/proc/%d/status", e.cmd.Process.Pid))
		for _, l := range strings.Split(string(data), "\n") {
			if strings.HasPrefix(l, "VmRSS") || strings.HasPrefix(l, "VmHWM") {
				t.Log(when, strings.Join(strings.Fields(l), " "))
			}
		}
	}
	usage("loaded")
	files, _ := filepath.Glob(os.Getenv("EAR_RECORDINGS"))
	for _, f := range files {
		wav, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		begun := time.Now()
		text, err := e.Hear(context.Background(), int(binary.LittleEndian.Uint32(wav[24:])), wav[44:], nil)
		if err != nil {
			t.Fatal(err)
		}
		t.Logf("%s %4d ms %s", filepath.Base(f), time.Since(begun).Milliseconds(), text)
	}
	usage("after")
	cpu := func() string {
		data, _ := os.ReadFile(fmt.Sprintf("/proc/%d/stat", e.cmd.Process.Pid))
		f := strings.Fields(string(data))
		if len(f) < 15 {
			return "?"
		}
		return f[13] + "+" + f[14]
	}
	a := cpu()
	time.Sleep(5 * time.Second)
	t.Logf("processor ticks before and after 5 idle seconds: %s, %s", a, cpu())
}
