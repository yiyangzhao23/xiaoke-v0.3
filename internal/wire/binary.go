package wire

import "encoding/binary"

// Sound and pictures go as they are, behind one or two numbers of 32 bits, the
// low byte first. Sound is mono PCM16, a picture is a JPEG.
//
//	to the program:  turn, sound                  what the player says, after Talk
//	                 0, sound                     the room, after Listen
//	                 SmallPicture, picture        the shared window, about every second
//	                 AskedPicture, ID, picture    the answer to a Look
//	to the page:     turn, clause, sound          her voice
//	                 turn, AsideSound, sound      what Aside is about
const (
	SmallPicture = 0xFFFFFFFF
	AskedPicture = 0xFFFFFFFD
	AsideSound   = 0xFFFFFFFF
)

// Sound is a piece of her voice for the page. It has provider.Rate samples a second.
func Sound(turn, clause int, pcm []int16) []byte {
	b := make([]byte, 0, 8+2*len(pcm))
	b = binary.LittleEndian.AppendUint32(b, uint32(turn))
	b = binary.LittleEndian.AppendUint32(b, uint32(clause))
	for _, s := range pcm {
		b = binary.LittleEndian.AppendUint16(b, uint16(s))
	}
	return b
}

// Number takes the first number off what the page has sent, or says that there
// is none.
func Number(b []byte) (n uint32, rest []byte, ok bool) {
	if len(b) < 4 {
		return 0, nil, false
	}
	return binary.LittleEndian.Uint32(b), b[4:], true
}
