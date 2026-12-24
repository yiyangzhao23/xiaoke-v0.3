// Taking the wanted files out of an archive.

package fetch

import (
	"archive/tar"
	"compress/bzip2"
	"context"
	"io"
	"os"
	"path"
	"path/filepath"
)

// unpack takes the wanted files out of the archive, whose hash is right.
func unpack(ctx context.Context, i Item) error {
	f, err := os.Open(part(i))
	if err != nil {
		return disk(err)
	}
	defer f.Close()
	fresh, err := os.MkdirTemp(filepath.Dir(i.Path), ".unpack-")
	if err != nil {
		return disk(err)
	}
	defer os.RemoveAll(fresh) // gone already when it was put in place
	left := len(i.Unpack)
	for t := tar.NewReader(bzip2.NewReader(f)); left > 0; {
		h, err := t.Next()
		if err != nil {
			return ErrDamaged
		}
		name := path.Base(h.Name)
		size, wanted := i.Unpack[name]
		if !wanted || h.Typeflag != tar.TypeReg {
			continue
		}
		if h.Size != size {
			return ErrDamaged
		}
		if err := extract(ctx, t, filepath.Join(fresh, name)); err != nil {
			return err
		}
		left--
	}
	for name, text := range i.Beside {
		if err := os.WriteFile(filepath.Join(fresh, name), text, 0o600); err != nil {
			return disk(err)
		}
	}
	// Only an incomplete folder of ours can be in the way.
	if err := os.RemoveAll(i.Path); err != nil {
		return disk(err)
	}
	if err := os.Rename(fresh, i.Path); err != nil {
		return disk(err)
	}
	return disk(os.Remove(part(i)))
}

// extract writes the file that the archive is at.
func extract(ctx context.Context, from io.Reader, path string) error {
	out, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return disk(err)
	}
	buf := make([]byte, 1<<20)
	for err == nil {
		var n int
		if ctx.Err() != nil {
			out.Close()
			return ctx.Err()
		}
		n, err = from.Read(buf)
		if n > 0 {
			if _, werr := out.Write(buf[:n]); werr != nil {
				out.Close()
				return disk(werr)
			}
		}
	}
	if err != io.EOF {
		out.Close()
		return ErrDamaged
	}
	return disk(out.Close())
}
