// A picture as 32 by 18 coarse cells, and how far two of them differ.
// For a closer comparison of one window see internal/world/frame.

package companion

import (
	"bytes"
	"errors"
	"image"
	"image/jpeg"
)

const (
	cols, rows = 32, 18
	// A cell counts as different from this much brightness or colour, out of 255.
	cellDiffers = 10
	black       = 6 // a point darker than this is black
)

// cell is the average brightness and colour of a piece of the picture.
type cell [3]int16

type sketch [cols * rows]cell

// sketchOf averages the picture into cells.
func sketchOf(pic []byte) (*sketch, float64, error) {
	img, err := jpeg.Decode(bytes.NewReader(pic))
	if err != nil {
		return nil, 0, err
	}
	y, ok := img.(*image.YCbCr)
	b := img.Bounds()
	if !ok || b.Dx() < cols || b.Dy() < rows {
		return nil, 0, errors.New("not a picture of a window")
	}
	var sum [cols * rows][3]int
	var count [cols * rows]int
	dark, points := 0, 0
	for py := b.Min.Y; py < b.Max.Y; py += 2 {
		r := (py - b.Min.Y) * rows / b.Dy()
		for px := b.Min.X; px < b.Max.X; px += 2 {
			i := r*cols + (px-b.Min.X)*cols/b.Dx()
			c := y.COffset(px, py)
			light := int(y.Y[y.YOffset(px, py)])
			if points++; light < black {
				dark++
			}
			sum[i][0] += light
			sum[i][1] += int(y.Cb[c])
			sum[i][2] += int(y.Cr[c])
			count[i]++
		}
	}
	s := &sketch{}
	for i := range sum {
		if count[i] == 0 {
			continue
		}
		for k := range sum[i] {
			s[i][k] = int16(sum[i][k] / count[i])
		}
	}
	return s, float64(dark) / float64(points), nil
}

func differ(a, b *sketch) float64 {
	n := 0
	for i := range a {
		for k := range a[i] {
			if d := a[i][k] - b[i][k]; d > cellDiffers || d < -cellDiffers {
				n++
				break
			}
		}
	}
	return float64(n) / float64(len(a))
}

// Apart is the share of two pictures that differs, 1 if one cannot be read.
func Apart(a, b []byte) float64 {
	x, _, e1 := sketchOf(a)
	y, _, e2 := sketchOf(b)
	if e1 != nil || e2 != nil {
		return 1
	}
	return differ(x, y)
}

// Size is how large a picture is.
func Size(pic []byte) (w, h int, err error) {
	c, err := jpeg.DecodeConfig(bytes.NewReader(pic))
	return c.Width, c.Height, err
}
