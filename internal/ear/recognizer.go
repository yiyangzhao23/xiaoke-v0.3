//go:build darwin || linux

// The recognizer inside the child: opened once, then asked for each piece of sound.
// Which ones there are is in internal/recognizer.

package ear

import (
	"errors"
	"fmt"
	"path/filepath"
	"runtime"
	"unsafe"

	"github.com/ebitengine/purego"

	table "xiaoke/internal/recognizer"
)

// recognizer is an open one, with the library's functions for it.
type recognizer struct {
	handle        uintptr
	newStream     func(uintptr) uintptr
	withWords     func(uintptr, cstr) uintptr // nil if it cannot expect words
	pieces        map[string]float64          // what it writes with, if it can
	freeStream    func(uintptr)
	accept        func(uintptr, int32, *float32, int32)
	decode        func(uintptr, uintptr)
	result        func(uintptr) *struct{ text cstr }
	destroyResult func(*struct{ text cstr })
}

// open makes ready the recognizer of that name, whose files are in folder.
func open(libraries, folder, name string) (*recognizer, error) {
	its, there := table.Named(name)
	if !there {
		return nil, fmt.Errorf("no recognizer is called %q", name)
	}
	file := func(role string) cstr { return c(filepath.Join(folder, its.Files[role].Name)) }
	r := &recognizer{}
	var k config
	k.sampleRate, k.featureDim = 16000, 80
	k.tokens, k.threads, k.provider, k.decodingMethod = file("tokens"), 2, c("cpu"), c("greedy_search")
	switch its.Kind {
	case "transducer":
		k.transducer, k.modelType = [3]cstr{file("encoder"), file("decoder"), file("joiner")}, c("transducer")
		// It looks for expected words only while it follows several ways at once.
		var err error
		if r.pieces, err = pieces(filepath.Join(folder, its.Files["tokens"].Name)); err != nil {
			return nil, err
		}
		k.decodingMethod, k.maxActivePaths, k.hotwordsScore = c("modified_beam_search"), 4, expected
	case "senseVoice":
		k.senseVoice.model, k.senseVoice.useITN = file("model"), 1
	default:
		return nil, fmt.Errorf("a recognizer of the kind %q cannot be opened yet", its.Kind)
	}
	lib, err := load(libraries)
	if err != nil {
		return nil, err
	}
	var create func(*config) uintptr
	purego.RegisterLibFunc(&create, lib, "SherpaOnnxCreateOfflineRecognizer")
	purego.RegisterLibFunc(&r.newStream, lib, "SherpaOnnxCreateOfflineStream")
	if its.Kind == "transducer" {
		purego.RegisterLibFunc(&r.withWords, lib, "SherpaOnnxCreateOfflineStreamWithHotwords")
	}
	purego.RegisterLibFunc(&r.freeStream, lib, "SherpaOnnxDestroyOfflineStream")
	purego.RegisterLibFunc(&r.accept, lib, "SherpaOnnxAcceptWaveformOffline")
	purego.RegisterLibFunc(&r.decode, lib, "SherpaOnnxDecodeOfflineStream")
	purego.RegisterLibFunc(&r.result, lib, "SherpaOnnxGetOfflineStreamResult")
	purego.RegisterLibFunc(&r.destroyResult, lib, "SherpaOnnxDestroyOfflineRecognizerResult")

	r.handle = create(&k)
	runtime.KeepAlive(&k)
	if r.handle == 0 {
		return nil, errors.New("the model could not be opened")
	}
	return r, nil
}

func (r *recognizer) hear(rate int, sound []float32, words []string) (string, error) {
	if len(sound) == 0 {
		return "", nil
	}
	var s uintptr
	if all := r.spelled(words); r.withWords != nil && all != "" {
		s = r.withWords(r.handle, c(all))
	} else {
		s = r.newStream(r.handle)
	}
	if s == 0 {
		return "", errors.New("no stream")
	}
	defer r.freeStream(s)
	r.accept(s, int32(rate), &sound[0], int32(len(sound)))
	r.decode(r.handle, s)
	got := r.result(s)
	if got == nil {
		return "", errors.New("no result")
	}
	defer r.destroyResult(got)
	if got.text == nil {
		return "", nil
	}
	n := 0
	for *(*byte)(unsafe.Add(unsafe.Pointer(got.text), n)) != 0 {
		n++
	}
	return string(unsafe.Slice(got.text, n)), nil
}
