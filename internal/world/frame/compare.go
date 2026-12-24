// How two pictures of one window are compared.

package frame

import (
	"image"

	"xiaoke/internal/act"
)

// How two pictures of one window are compared. Brightness and colour go from
// 0 to 255.
const (
	slight = 24 // one pixel is different to an eye
	specks = 12 // fewer different pixels than this are still the same picture
	marked = 30 // the average of a cell is plainly different
	// Of the window, plainly different. Drifting clouds and small figures that
	// walk come to 0.012, a dialog of a tenth of the window to 0.069.
	OtherScene = 0.05

	patchCells = 12 // the surroundings of a point, this many cells each way
	patchOther = 6  // something else is there if more than one cell in this many is plainly different
)

// Same says whether nothing that an eye would notice is different.
func Same(a, b []byte) bool {
	x, e1 := decode(a)
	y, e2 := decode(b)
	if e1 != nil || e2 != nil || x.Bounds() != y.Bounds() {
		return false
	}
	p, ok1 := x.(*image.YCbCr)
	q, ok2 := y.(*image.YCbCr)
	if !ok1 || !ok2 || len(p.Y) != len(q.Y) || len(p.Cb) != len(q.Cb) {
		return false
	}
	n := 0
	for i := range p.Y {
		if d := int(p.Y[i]) - int(q.Y[i]); d > slight || d < -slight {
			n++
		}
	}
	for i := range p.Cb {
		if d := int(p.Cb[i]) - int(q.Cb[i]); d > slight || d < -slight {
			n++
		}
		if d := int(p.Cr[i]) - int(q.Cr[i]); d > slight || d < -slight {
			n++
		}
	}
	return n < specks
}

// OtherAt says whether something else is at a point, 0 to 1, than in the
// picture before. It compares only what lies right at the point: behind and
// beside a button games let clouds pass.
func OtherAt(before, now []byte, at act.Point) bool {
	a, ok1 := patch(before, at)
	b, ok2 := patch(now, at)
	if !ok1 || !ok2 {
		return true
	}
	n := 0
	for i := range a {
		for k := range a[i] {
			if d := a[i][k] - b[i][k]; d > marked || d < -marked {
				n++
				break
			}
		}
	}
	return n > len(a)/patchOther
}

// Apart is the share of a window that is plainly different, 1 if that cannot
// be told. Slow changes of light and clouds do not count.
func Apart(a, b []byte) float64 {
	x, e1 := decode(a)
	y, e2 := decode(b)
	p, ok1 := x.(*image.YCbCr)
	q, ok2 := y.(*image.YCbCr)
	if e1 != nil || e2 != nil || !ok1 || !ok2 {
		return 1
	}
	const cols, rows = 32, 18
	n := 0
	for i := range cols * rows {
		c, d := mean(p, i%cols, i/cols, cols, rows), mean(q, i%cols, i/cols, cols, rows)
		for k := range c {
			if e := c[k] - d[k]; e > marked || e < -marked {
				n++
				break
			}
		}
	}
	return float64(n) / (cols * rows)
}

// mean is the average of one of cols by rows cells.
func mean(m *image.YCbCr, col, row, cols, rows int) (out [3]int) {
	r := m.Bounds()
	n := 0
	for y := r.Min.Y + row*r.Dy()/rows; y < r.Min.Y+(row+1)*r.Dy()/rows; y += 2 {
		for x := r.Min.X + col*r.Dx()/cols; x < r.Min.X+(col+1)*r.Dx()/cols; x += 2 {
			c := m.COffset(x, y)
			out[0] += int(m.Y[m.YOffset(x, y)])
			out[1] += int(m.Cb[c])
			out[2] += int(m.Cr[c])
			n++
		}
	}
	for k := range out {
		out[k] /= max(1, n)
	}
	return out
}

// patch is about 4 % of the picture's width around a point, in 12 by 12
// averages, so that two pictures of different size can be compared.
func patch(b []byte, at act.Point) (out [patchCells * patchCells][3]int, ok bool) {
	m, err := decode(b)
	y, is := m.(*image.YCbCr)
	if err != nil || !is {
		return out, false
	}
	r := y.Bounds()
	half := max(12, float64(r.Dx())*0.02)
	cx, cy := float64(r.Min.X)+at.X*float64(r.Dx()), float64(r.Min.Y)+at.Y*float64(r.Dy())
	for i := range out {
		x0, y0 := cx-half+2*half*float64(i%patchCells)/patchCells, cy-half+2*half*float64(i/patchCells)/patchCells
		n := 0
		for py := int(y0); py <= int(y0+2*half/patchCells); py++ {
			for px := int(x0); px <= int(x0+2*half/patchCells); px++ {
				if !image.Pt(px, py).In(r) {
					continue
				}
				c := y.COffset(px, py)
				out[i][0] += int(y.Y[y.YOffset(px, py)])
				out[i][1] += int(y.Cb[c])
				out[i][2] += int(y.Cr[c])
				n++
			}
		}
		for k := range out[i] {
			out[i][k] /= max(1, n)
		}
	}
	return out, true
}
