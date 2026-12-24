//go:build darwin || linux

// Opening sherpa-onnx, the library that does the recognizing.

package ear

import (
	"fmt"
	"path/filepath"
	"runtime"
	"unsafe"

	"github.com/ebitengine/purego"
)

// libraryVersion is the only version whose structures match the ones below.
const libraryVersion = "2.0.4"

// cstr is a text for the library: it ends with a zero.
type cstr = *byte

func c(s string) cstr { return unsafe.SliceData(append([]byte(s), 0)) }

func libraryNames() (string, string) {
	if runtime.GOOS == "darwin" {
		return "libonnxruntime.dylib", "libsherpa-onnx-c-api.dylib"
	}
	return "libonnxruntime.so", "libsherpa-onnx-c-api.so"
}

// load opens the library and checks its version.
func load(libraries string) (uintptr, error) {
	runtimeName, api := libraryNames()
	if _, err := purego.Dlopen(filepath.Join(libraries, runtimeName), purego.RTLD_NOW|purego.RTLD_GLOBAL); err != nil {
		return 0, err
	}
	lib, err := purego.Dlopen(filepath.Join(libraries, api), purego.RTLD_NOW|purego.RTLD_GLOBAL)
	if err != nil {
		return 0, err
	}
	var version func() string
	purego.RegisterLibFunc(&version, lib, "SherpaOnnxGetVersionStr")
	if v := version(); v != libraryVersion {
		return 0, fmt.Errorf("library is %s, not %s", v, libraryVersion)
	}
	return lib, nil
}
