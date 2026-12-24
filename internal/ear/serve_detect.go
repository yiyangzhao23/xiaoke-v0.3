// The child's side of the speech detector: sound in, one byte out for each piece.

package ear

import (
	_ "embed"
	"encoding/binary"
	"errors"
	"io"
	"math"
	"os"
)

// speechPause is how long a silence, in seconds, ends what was said.
const speechPause = 0.6

// Silero VAD, MIT licence, as published with sherpa-onnx.
//
//go:embed silero_vad.onnx
var vadFile []byte

// ServeDetector is the child's side: mono PCM16 at 16 kHz in lengths of at
// most a second, each answered with one byte, 1 while somebody speaks.
func ServeDetector(libraries string, in io.Reader, out io.Writer) error {
	f, err := os.CreateTemp("", "vad-*.onnx")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(vadFile)
	if err := errors.Join(err, f.Close()); err != nil {
		return err
	}
	d, err := openDetector(libraries, f.Name())
	if err != nil {
		return err
	}
	os.Remove(f.Name())
	for {
		var n uint32
		if binary.Read(in, binary.LittleEndian, &n) != nil {
			return nil
		}
		if n > 32000 || n%2 != 0 {
			return errors.New("bad request")
		}
		pcm := make([]byte, n)
		if _, err := io.ReadFull(in, pcm); err != nil {
			return nil
		}
		sound := make([]float32, n/2)
		for i := range sound {
			sound[i] = float32(int16(binary.LittleEndian.Uint16(pcm[2*i:]))) / (math.MaxInt16 + 1)
		}
		said := []byte{0}
		if d.speaking(sound) {
			said[0] = 1
		}
		if _, err := out.Write(said); err != nil {
			return nil
		}
	}
}
