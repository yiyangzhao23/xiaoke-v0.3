package main

import (
	"context"
	"encoding/binary"
	"errors"
	"os"
	"os/exec"
	"path"

	"xiaoke/internal/ear"
	"xiaoke/internal/fetch"
	"xiaoke/internal/provider"
	"xiaoke/internal/server"
	"xiaoke/internal/settings"
)

// earArgument makes this program the recognizer's child process.
const earArgument = "hear-for-xiaoke"

// detectArgument makes it the speech detector's.
const detectArgument = "listen-for-xiaoke"

// ears are what she hears with on this computer.
type ears struct {
	files    *server.Files
	child    *ear.Ear
	detector *ear.Detector
	hear     func(ctx context.Context, wav []byte) (string, error)
}

// openEars finds the recognizer and begins it, if its files are here. names are
// words that the player may say and that no recognizer expects.
func openEars(o options, models *settings.Models, names func() []string) *ears {
	config, _ := models.Now()
	own := config.OwnEars()
	files := &server.Files{Ear: fetch.Recognizer(o.data, own), Avatar: fetch.Avatar(o.data)}
	if o.downloads != "" {
		for _, i := range []*fetch.Item{&files.Ear, &files.Avatar} {
			i.URL = o.downloads + "/" + path.Base(i.URL)
		}
	}
	e := &ears{files: files, child: newEar(o.libraries, files.Ear.Path, own.Name), detector: newDetector(o.libraries)}
	e.hear = hearWith(e.child, files.Ear, names)
	files.Unable = e.child.Unable
	files.Ready = func() { e.child.Start() }
	if files.Ear.Have() {
		go e.child.Start() // so the first words do not wait for it
	}
	return e
}

func (e *ears) close() {
	e.detector.Close()
	e.child.Close()
	e.files.Stop()
}

// newEar hears on this computer once the recognizer's files are here.
func newEar(libraries, folder, name string) *ear.Ear {
	return &ear.Ear{Command: func() *exec.Cmd {
		exe, _ := os.Executable()
		cmd := exec.Command(exe, earArgument, libraries, folder, name)
		cmd.Env = []string{} // nothing of ours, the key least of all
		return cmd
	}}
}

// newDetector hears when somebody speaks.
func newDetector(libraries string) *ear.Detector {
	return &ear.Detector{Command: func() *exec.Cmd {
		exe, _ := os.Executable()
		cmd := exec.Command(exe, detectArgument, libraries)
		cmd.Env = []string{}
		return cmd
	}}
}

// hearWith hears with the recognizer on this computer. Names are asked for
// each time, so one that she has just learnt is expected in the next sentence.
func hearWith(e *ear.Ear, files fetch.Item, names func() []string) func(context.Context, []byte) (string, error) {
	return func(ctx context.Context, wav []byte) (string, error) {
		if !files.Have() {
			return "", &provider.Error{Op: "hear", Kind: provider.KindEarWait}
		}
		text, err := e.Hear(ctx, int(binary.LittleEndian.Uint32(wav[24:])), wav[44:], names())
		if errors.Is(err, ear.ErrUnable) {
			return "", &provider.Error{Op: "hear", Kind: provider.KindEarNone, Err: err}
		}
		return text, err
	}
}
