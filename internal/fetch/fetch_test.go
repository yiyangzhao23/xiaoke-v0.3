package fetch

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path"
	"path/filepath"
	"slices"
	"sync/atomic"
	"testing"
	"time"

	"xiaoke/internal/recognizer"
)

func body(n int) ([]byte, string) {
	b := make([]byte, n)
	for i := range b {
		b[i] = byte(i * i >> 3)
	}
	sum := sha256.Sum256(b)
	return b, hex.EncodeToString(sum[:])
}

func finish(t *testing.T, s *Set) Progress {
	s.Start()
	for range 600 {
		if p := s.Progress(); p.State != "working" {
			return p
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("never finished")
	return Progress{}
}

func TestDownloadGoesOnWhereItStopped(t *testing.T) {
	data, sum := body(900_000)
	var sent atomic.Int64
	cut := true
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if cut {
			cut = false
			w.Header().Set("Content-Length", "900000")
			w.Write(data[:500_000])
			sent.Add(500_000)
			panic(http.ErrAbortHandler)
		}
		n := httptest.NewRecorder()
		http.ServeContent(n, r, "", time.Time{}, bytes.NewReader(data))
		for k, v := range n.Header() {
			w.Header()[k] = v
		}
		w.WriteHeader(n.Code)
		sent.Add(int64(n.Body.Len()))
		w.Write(n.Body.Bytes())
	}))
	defer srv.Close()
	dir := t.TempDir()
	s := &Set{Items: []Item{{URL: srv.URL, SHA256: sum, Size: 900_000, Path: filepath.Join(dir, "deep", "f")}}}
	if p := finish(t, s); p.State != "done" || p.Done != p.Total {
		t.Fatal(p)
	}
	got, err := os.ReadFile(s.Items[0].Path)
	if err != nil || !bytes.Equal(got, data) || sent.Load() > 1_000_000 {
		t.Fatal("not whole, or fetched twice: ", err, len(got), sent.Load())
	}
	// A new start with the file in place asks for nothing.
	srv.Close()
	if p := (&Set{Items: s.Items}).Progress(); p.State != "done" {
		t.Fatal(p)
	}
}

func TestWrongBytesAreNeverPutInPlace(t *testing.T) {
	data, _ := body(1000)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write(data) }))
	defer srv.Close()
	i := Item{URL: srv.URL, SHA256: hex.EncodeToString(make([]byte, 32)), Size: 1000, Path: filepath.Join(t.TempDir(), "f")}
	if p := finish(t, &Set{Items: []Item{i}}); !errors.Is(p.Err, ErrDamaged) || p.State != "failed" || i.Have() {
		t.Fatal(p)
	}
	if _, err := os.Stat(part(i)); !os.IsNotExist(err) {
		t.Fatal("the damaged part is still there")
	}
}

func TestStopKeepsWhatIsHere(t *testing.T) {
	data, sum := body(1000)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Length", "1000")
		w.Write(data[:400])
		w.(http.Flusher).Flush()
		<-r.Context().Done()
	}))
	defer srv.Close()
	s := &Set{Items: []Item{{URL: srv.URL, SHA256: sum, Size: 1000, Path: filepath.Join(t.TempDir(), "f")}}}
	s.Start()
	for s.Progress().Done < 400 {
		time.Sleep(5 * time.Millisecond)
	}
	s.Stop()
	if p := (&Set{Items: s.Items}).Progress(); p.Done != 400 || p.State != "" {
		t.Fatal(p)
	}
	// A server that goes silent counts as a cut line.
	s.Stall = 20 * time.Millisecond
	if p := finish(t, s); !errors.Is(p.Err, ErrNetwork) {
		t.Fatal(p)
	}
}

// With FETCH_ARCHIVE set to the recognizer's archive, unpack the real one.
func TestRealArchive(t *testing.T) {
	archive := os.Getenv("FETCH_ARCHIVE")
	if archive == "" {
		t.Skip("no archive given")
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, archive) }))
	defer srv.Close()
	names := recognizer.Names()
	at := slices.IndexFunc(names, func(n string) bool {
		r, _ := recognizer.Named(n)
		return path.Base(r.URL) == filepath.Base(archive)
	})
	if at < 0 {
		t.Fatal("this archive is no recognizer's")
	}
	r, _ := recognizer.Named(names[at])
	i := Recognizer(t.TempDir(), r)
	i.URL = srv.URL
	begun := time.Now()
	if p := finishLong(t, &Set{Items: []Item{i}}); p.State != "done" || !i.Have() {
		t.Fatal(p)
	}
	t.Log("fetched from this computer, checked and unpacked in", time.Since(begun))
}

func finishLong(t *testing.T, s *Set) Progress {
	s.Start()
	for range 1200 {
		if p := s.Progress(); p.State != "working" {
			return p
		}
		time.Sleep(50 * time.Millisecond)
	}
	t.Fatal("never finished")
	return Progress{}
}
