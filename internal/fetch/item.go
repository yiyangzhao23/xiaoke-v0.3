// One file to fetch, and why that can fail.

package fetch

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"syscall"
)

// Item is one file to fetch.
type Item struct {
	URL    string
	SHA256 string
	Size   int64
	Path   string // the finished file, or with Unpack the finished folder
	// Unpack names the files to take out of a .tar.bz2, wherever they are in
	// it, with their sizes. The archive itself is then deleted.
	Unpack map[string]int64
	// Beside are files of our own that go into the finished folder.
	Beside map[string][]byte
}

// Why a download failed.
var (
	ErrNetwork = errors.New("the download was cut off")
	ErrDamaged = errors.New("the download is damaged")
	ErrFull    = errors.New("the disk is full")
	ErrDisk    = errors.New("the file could not be written")
)

// Have reports whether the item is in place.
func (i Item) Have() bool {
	if i.Unpack == nil {
		return sized(i.Path, i.Size)
	}
	for name, size := range i.Unpack {
		if !sized(filepath.Join(i.Path, name), size) {
			return false
		}
	}
	return true
}

func sized(path string, size int64) bool {
	st, err := os.Stat(path)
	return err == nil && st.Mode().IsRegular() && st.Size() == size
}

// part is where an item grows until it is whole.
func part(i Item) string { return i.Path + ".part" }

// disk is what a failure of the disk means for the player.
func disk(err error) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, syscall.ENOSPC) {
		return ErrFull
	}
	return fmt.Errorf("%w: %v", ErrDisk, err)
}
