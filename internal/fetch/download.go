// One file from the net into its part file, going on where it stopped.

package fetch

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"hash"
	"io"
	"net/http"
	"os"
	"time"
)

// partial is a part file with the hash of what is in it.
type partial struct {
	file *os.File
	sum  hash.Hash
	have int64
}

func openPartial(path string) (*partial, error) {
	f, err := os.OpenFile(path, os.O_RDWR|os.O_CREATE, 0o600)
	if err != nil {
		return nil, disk(err)
	}
	p := &partial{file: f, sum: sha256.New()}
	if p.have, err = io.Copy(p.sum, f); err != nil {
		f.Close()
		return nil, disk(err)
	}
	return p, nil
}

func (p *partial) restart() error {
	p.sum.Reset()
	p.have = 0
	if err := p.file.Truncate(0); err != nil {
		return disk(err)
	}
	_, err := p.file.Seek(0, io.SeekStart)
	return disk(err)
}

func (p *partial) add(b []byte) error {
	if _, err := p.file.Write(b); err != nil {
		return disk(err)
	}
	p.sum.Write(b)
	p.have += int64(len(b))
	return nil
}

// download gets the rest of the part file and checks its hash. A damaged file
// is removed.
func (s *Set) download(ctx context.Context, i Item) error {
	p, err := openPartial(part(i))
	if err != nil {
		return err
	}
	defer p.file.Close()
	if p.have > i.Size {
		if err := p.restart(); err != nil {
			return err
		}
	}
	s.at(i, p.have)
	if p.have < i.Size {
		if err := s.rest(ctx, i, p); err != nil {
			return err
		}
	}
	if hex.EncodeToString(p.sum.Sum(nil)) != i.SHA256 {
		os.Remove(part(i))
		s.at(i, 0)
		return ErrDamaged
	}
	return disk(p.file.Sync())
}

// rest asks the server for what is not here yet. A line on which nothing comes
// for a while is cut.
func (s *Set) rest(ctx context.Context, i Item, p *partial) error {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	stall := s.Stall
	if stall == 0 {
		stall = 30 * time.Second
	}
	watch := time.AfterFunc(stall, cancel)
	defer watch.Stop()
	resp, err := s.ask(ctx, i, p)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	buf := make([]byte, 128<<10)
	for {
		n, err := resp.Body.Read(buf)
		if n > 0 {
			watch.Reset(stall)
			if p.have+int64(n) > i.Size {
				os.Remove(part(i))
				return ErrDamaged
			}
			if err := p.add(buf[:n]); err != nil {
				return err
			}
			s.at(i, p.have)
		}
		if err == io.EOF {
			break
		}
		if err != nil {
			return ErrNetwork
		}
	}
	if p.have < i.Size {
		return ErrNetwork
	}
	return nil
}

// ask gives the open answer, from the byte on that is missing. If the server
// sends the file whole, the part file starts over.
func (s *Set) ask(ctx context.Context, i Item, p *partial) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, i.URL, nil)
	if err != nil {
		return nil, ErrNetwork
	}
	if p.have > 0 {
		req.Header.Set("Range", fmt.Sprintf("bytes=%d-", p.have))
	}
	client := s.HTTP
	if client == nil {
		client = http.DefaultClient
	}
	resp, err := client.Do(req)
	if err != nil {
		return nil, ErrNetwork
	}
	switch resp.StatusCode {
	case http.StatusPartialContent:
		var from int64
		if _, err = fmt.Sscanf(resp.Header.Get("Content-Range"), "bytes %d-", &from); err != nil || from != p.have {
			err = ErrNetwork
		}
	case http.StatusOK: // the server sends it whole
		if p.have > 0 {
			err = p.restart()
		}
	default:
		err = ErrNetwork
	}
	if err != nil {
		resp.Body.Close()
		return nil, err
	}
	return resp, nil
}
