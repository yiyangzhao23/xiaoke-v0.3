// The files there are: where each comes from and where it goes.

package fetch

import (
	"path/filepath"

	"xiaoke/internal/recognizer"
)

// Recognizer is what she hears with on this computer.
func Recognizer(dir string, r recognizer.Recognizer) Item {
	unpack := map[string]int64{}
	for _, f := range r.Files {
		unpack[f.Name] = f.Size
	}
	return Item{URL: r.URL, SHA256: r.SHA256, Size: r.Size, Path: filepath.Join(dir, r.Name), Unpack: unpack, Beside: r.Beside()}
}

// Avatar is 《破茧》 from the original project. It is fetched only when the
// user picks it, and its own terms apply.
func Avatar(dir string) Item {
	return Item{
		URL:    "https://raw.githubusercontent.com/yiyangzhao23/reactive-avatar/5d09ab1188026b0ac790302cb5515ef3599325f3/avatar-live/model.vrm",
		SHA256: "74fdd0b5eca1c194f1d8063bb77a3d37a5f9e9042b7b51eaebec596bfb509731",
		Size:   74820288,
		Path:   filepath.Join(dir, "pojian.vrm"),
	}
}
