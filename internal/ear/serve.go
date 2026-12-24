// The child's side of the recognizer: requests in, one line of JSON out for each.

package ear

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"math"
	"strings"
)

// Bytes in one request.
const (
	maxSound = 48000 * 60 * 2
	maxWords = 64 << 10
)

// answer is one line from the child.
type answer struct {
	Ready bool   `json:"ready,omitempty"`
	Text  string `json:"text,omitempty"`
	Err   string `json:"err,omitempty"`
}

// Serve is the child's side, with the recognizer of that name, whose files are
// in folder. It returns when in ends.
func Serve(libraries, folder, name string, in io.Reader, out io.Writer) error {
	say := json.NewEncoder(out)
	r, err := open(libraries, folder, name)
	if err != nil {
		say.Encode(answer{Err: err.Error()})
		return err
	}
	say.Encode(answer{Ready: true})
	head := make([]byte, 12)
	for {
		if _, err := io.ReadFull(in, head); err != nil {
			return nil
		}
		rate, n := binary.LittleEndian.Uint32(head), binary.LittleEndian.Uint32(head[4:])
		w := binary.LittleEndian.Uint32(head[8:])
		if n > maxSound || w > maxWords || n%2 != 0 || rate < 8000 || rate > 48000 {
			return errors.New("bad request")
		}
		pcm, words := make([]byte, n), make([]byte, w)
		if _, err := io.ReadFull(in, pcm); err != nil {
			return nil
		}
		if _, err := io.ReadFull(in, words); err != nil {
			return nil
		}
		sound := make([]float32, n/2)
		for i := range sound {
			sound[i] = float32(int16(binary.LittleEndian.Uint16(pcm[2*i:]))) / (math.MaxInt16 + 1)
		}
		text, err := r.hear(int(rate), sound, strings.Split(string(words), "\n"))
		if err != nil {
			say.Encode(answer{Err: err.Error()})
		} else {
			say.Encode(answer{Text: text})
		}
	}
}
