package frame

import (
	"image"
	"image/color"
	"image/draw"
	"testing"

	"xiaoke/internal/act"
)

// The ring is around the target, near an edge of the window too.
func TestCutOutAtAnEdge(t *testing.T) {
	t.Parallel()
	for _, size := range []image.Point{{1280, 800}, {640, 360}, {900, 200}} {
		m := image.NewRGBA(image.Rect(0, 0, size.X, size.Y))
		for _, at := range []act.Point{{X: 0.5, Y: 0.5}, {X: 0.5, Y: 0.03}, {X: 0.01, Y: 0.99}, {X: 0.99, Y: 0.02}} {
			// White only at the point: the ring must still be around it.
			draw.Draw(m, m.Bounds(), image.NewUniform(color.Gray{90}), image.Point{}, draw.Src)
			x, y := int(at.X*float64(size.X)), int(at.Y*float64(size.Y))
			draw.Draw(m, image.Rect(x-5, y-5, x+6, y+6), image.NewUniform(color.RGBA{0, 0, 255, 255}), image.Point{}, draw.Src)
			c, err := decode(Around(Encode(m), at))
			if err != nil {
				t.Fatal(err)
			}
			var spot, ring, ns, nr image.Point
			for py := range c.Bounds().Dy() {
				for px := range c.Bounds().Dx() {
					switch r, g, b, _ := c.At(px, py).RGBA(); {
					case b > 0xc000 && r < 0x4000:
						spot, ns = spot.Add(image.Pt(px, py)), ns.Add(image.Pt(1, 1))
					case r > 0xc000 && g < 0x5000:
						ring, nr = ring.Add(image.Pt(px, py)), nr.Add(image.Pt(1, 1))
					}
				}
			}
			if ns.X == 0 || nr.X == 0 {
				t.Fatalf("%v at %v: no spot or no ring", size, at)
			}
			// Near an edge a part of the ring is cut off, so it is not exact.
			if d := spot.Div(ns.X).Sub(ring.Div(nr.X)); max(d.X, -d.X, d.Y, -d.Y) > 25 {
				t.Errorf("%v at %v: the ring is %v away", size, at, d)
			}
		}
	}
}
