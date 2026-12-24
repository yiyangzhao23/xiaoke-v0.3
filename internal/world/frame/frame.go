// Package frame has the pictures of a window: frame.go cuts them, compare.go
// says how far two of them differ, around.go shows a target in one, with a ring
// around it. It knows nothing of moves or tools, and keeps nothing.
package frame

import (
	"bytes"
	"image"
	"image/draw"
	"image/jpeg"
)

// Part is a piece of the window, 0 to 1 from its top left.
type Part struct{ L, T, R, B float64 }

// quality is that of the JPEGs we make.
const quality = 85

func decode(b []byte) (image.Image, error) { return jpeg.Decode(bytes.NewReader(b)) }

// Encode makes a JPEG.
func Encode(m image.Image) []byte {
	var b bytes.Buffer
	_ = jpeg.Encode(&b, m, &jpeg.Options{Quality: quality})
	return b.Bytes()
}

// Cut takes a part out of a picture; nil if it cannot be read.
func Cut(b []byte, p Part) []byte {
	m, err := decode(b)
	if err != nil {
		return nil
	}
	r := m.Bounds()
	at := func(x, y float64) image.Point {
		return image.Pt(r.Min.X+int(x*float64(r.Dx())+0.5), r.Min.Y+int(y*float64(r.Dy())+0.5))
	}
	q := image.Rectangle{Min: at(p.L, p.T), Max: at(p.R, p.B)}.Intersect(r)
	if q.Empty() {
		return nil
	}
	out := image.NewRGBA(image.Rect(0, 0, q.Dx(), q.Dy()))
	draw.Draw(out, out.Bounds(), m, q.Min, draw.Src)
	return Encode(out)
}
