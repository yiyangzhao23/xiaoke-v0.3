//go:build darwin || linux

// The speech detector inside the child.

package ear

import (
	"errors"
	"runtime"

	"github.com/ebitengine/purego"
)

// vadModel is one kind of detector in vadConfig.
type vadModel struct {
	model                            cstr
	threshold, minSilence, minSpeech float32
	window                           int32
	maxSpeech                        float32
}

// vadConfig is SherpaOnnxVadModelConfig, from the same header.
type vadConfig struct {
	silero     vadModel
	sampleRate int32
	threads    int32
	provider   cstr
	debug      int32
	ten        vadModel
}

// detector is an open one, with the library's functions for it.
type detector struct {
	handle   uintptr
	accept   func(uintptr, *float32, int32)
	detected func(uintptr) int32
	clear    func(uintptr)
}

func openDetector(libraries, model string) (*detector, error) {
	lib, err := load(libraries)
	if err != nil {
		return nil, err
	}
	var create func(*vadConfig, float32) uintptr
	d := &detector{}
	purego.RegisterLibFunc(&create, lib, "SherpaOnnxCreateVoiceActivityDetector")
	purego.RegisterLibFunc(&d.accept, lib, "SherpaOnnxVoiceActivityDetectorAcceptWaveform")
	purego.RegisterLibFunc(&d.detected, lib, "SherpaOnnxVoiceActivityDetectorDetected")
	purego.RegisterLibFunc(&d.clear, lib, "SherpaOnnxVoiceActivityDetectorClear")
	k := vadConfig{sampleRate: 16000, threads: 1, provider: c("cpu")}
	k.silero = vadModel{c(model), 0.5, speechPause, 0.1, 512, 60}
	d.handle = create(&k, 5)
	runtime.KeepAlive(&k)
	if d.handle == 0 {
		return nil, errors.New("the speech detector could not be opened")
	}
	return d, nil
}

func (d *detector) speaking(sound []float32) bool {
	if len(sound) > 0 {
		d.accept(d.handle, &sound[0], int32(len(sound)))
	}
	on := d.detected(d.handle) != 0
	d.clear(d.handle) // finished stretches are not kept
	return on
}
