// The pictures of a target, with a ring around it.

package frame

import (
	"image"
	"image/color"
	"image/draw"
	"math"

	"xiaoke/internal/act"
)

// Around cuts out the surroundings of a point and puts a ring on it.
func Around(shot []byte, at act.Point) []byte {
	m, err := decode(shot)
	if err != nil {
		return nil
	}
	r := m.Bounds()
	x, y := r.Min.X+int(at.X*float64(r.Dx())), r.Min.Y+int(at.Y*float64(r.Dy()))
	// Wide enough for a price at the other end of a row, as in some
	// shops, and under a card, or a warning above the button.
	w, h := max(200, r.Dx()*30/100), max(150, r.Dy()*28/100)
	q := image.Rect(x-w, y-h, x+w, y+h)
	// At an edge it moves inwards and keeps its size.
	q = q.Add(image.Pt(max(0, r.Min.X-q.Min.X)-max(0, q.Max.X-r.Max.X), max(0, r.Min.Y-q.Min.Y)-max(0, q.Max.Y-r.Max.Y))).Intersect(r)
	out := image.NewRGBA(image.Rect(0, 0, q.Dx(), q.Dy()))
	draw.Draw(out, out.Bounds(), m, q.Min, draw.Src)
	ring(out, float64(x-q.Min.X), float64(y-q.Min.Y), math.Max(14, float64(r.Dx())*0.02))
	return Encode(out)
}

// Whole is the whole window, small, with the same ring. What kind of window it
// is may stand far from the target: the sign over a shop, for example.
func Whole(shot []byte, at act.Point) []byte {
	m, err := decode(shot)
	if err != nil {
		return nil
	}
	const wide = 640
	r := m.Bounds()
	scale := math.Min(1, wide/float64(max(1, r.Dx(), r.Dy())))
	w, h := max(1, int(float64(r.Dx())*scale)), max(1, int(float64(r.Dy())*scale))
	out := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := range h {
		for x := range w {
			var sum [3]uint32
			for _, d := range [4][2]float64{{0.25, 0.25}, {0.75, 0.25}, {0.25, 0.75}, {0.75, 0.75}} {
				cr, cg, cb, _ := m.At(r.Min.X+int((float64(x)+d[0])/scale), r.Min.Y+int((float64(y)+d[1])/scale)).RGBA()
				sum[0], sum[1], sum[2] = sum[0]+cr>>8, sum[1]+cg>>8, sum[2]+cb>>8
			}
			out.SetRGBA(x, y, color.RGBA{uint8(sum[0] / 4), uint8(sum[1] / 4), uint8(sum[2] / 4), 255})
		}
	}
	ring(out, at.X*float64(w), at.Y*float64(h), 14)
	return Encode(out)
}

func ring(out *image.RGBA, cx, cy, radius float64) {
	for y := max(0, int(cy-radius)-4); y < min(out.Bounds().Dy(), int(cy+radius)+5); y++ {
		for x := max(0, int(cx-radius)-4); x < min(out.Bounds().Dx(), int(cx+radius)+5); x++ {
			switch d := math.Abs(math.Hypot(float64(x)-cx, float64(y)-cy) - radius); {
			case d <= 1.5:
				out.Set(x, y, color.RGBA{255, 0, 160, 255})
			case d <= 3:
				out.Set(x, y, color.White)
			}
		}
	}
}
