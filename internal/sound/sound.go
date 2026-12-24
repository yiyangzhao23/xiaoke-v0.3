// Package sound has the few things that several parts of the program do with raw
// sound, which is always mono PCM16, the low byte first. It has this one file.
// What sounds mean, such as speech and pauses, is in internal/talk/segment.
package sound

import (
	"encoding/binary"
	"math"
)

// Loudness is how loud the sound is, from 0 to 1: the root of its mean square.
func Loudness(pcm []byte) float64 {
	var sum float64
	for i := 0; i+1 < len(pcm); i += 2 {
		v := float64(int16(binary.LittleEndian.Uint16(pcm[i:]))) / 32768
		sum += v * v
	}
	return math.Sqrt(sum / float64(max(1, len(pcm)/2)))
}

// WAV is the sound as a file, for a service that takes recordings. rate is in
// samples a second.
func WAV(pcm []byte, rate int) []byte {
	b := []byte("RIFF")
	b = binary.LittleEndian.AppendUint32(b, uint32(36+len(pcm)))
	b = append(b, "WAVEfmt "...)
	b = binary.LittleEndian.AppendUint32(b, 16)
	b = binary.LittleEndian.AppendUint16(b, 1)
	b = binary.LittleEndian.AppendUint16(b, 1)
	b = binary.LittleEndian.AppendUint32(b, uint32(rate))
	b = binary.LittleEndian.AppendUint32(b, uint32(2*rate))
	b = binary.LittleEndian.AppendUint16(b, 2)
	b = binary.LittleEndian.AppendUint16(b, 16)
	b = append(b, "data"...)
	b = binary.LittleEndian.AppendUint32(b, uint32(len(pcm)))
	return append(b, pcm...)
}
