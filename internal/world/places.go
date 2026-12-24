// The places in a window as she writes them, turned into points and parts:
//   "500,300"          a point in thousandths of the window, from its top left
//   "B:500,300"        the same in the close-up named B, one of the last two pictures
//   "#7", "开始游戏"    by number or by its whole name, a thing on the system's list
//   "100,200,400,500"  a part: left, top, right, bottom

package world

import (
	"fmt"
	"slices"
	"strconv"
	"strings"

	"xiaoke/internal/act"
)

// mostListed is how many things of the system's list she gets.
const mostListed = 40

func listed(list []act.Thing) string {
	if len(list) == 0 {
		return "系统没有列出按钮和文字，只有画面。"
	}
	var b strings.Builder
	b.WriteString("系统列出：")
	for i, x := range list[:min(len(list), mostListed)] {
		m := x.Middle()
		name := x.Name
		if x.Secret {
			name = "密码"
		}
		if i > 0 {
			b.WriteString("；")
		}
		fmt.Fprintf(&b, "#%d %s“%s”%.0f,%.0f", i+1, x.Role, cut(name, 30), m.X*1000, m.Y*1000)
	}
	b.WriteString("。")
	if n := len(list) - mostListed; n > 0 {
		fmt.Fprintf(&b, "还有 %d 样没列。", n)
	}
	return b.String()
}

// thing finds an entry of the list by "#7" or by its whole name.
func (t *Turn) thing(s string) (*act.Thing, string) {
	if n, ok := strings.CutPrefix(s, "#"); ok {
		i, err := strconv.Atoi(n)
		if err != nil || i < 1 || i > min(len(t.list), mostListed) {
			return nil, "清单里没有 " + s
		}
		return &t.list[i-1], ""
	}
	var found *act.Thing
	for i := range t.list {
		if t.list[i].Name == s {
			if found != nil {
				return nil, "清单里不止一个“" + cut(s, 20) + "”，写编号"
			}
			found = &t.list[i]
		}
	}
	if found == nil {
		return nil, "清单里没有“" + cut(s, 20) + "”，写坐标"
	}
	return found, ""
}

func numbers(s string, n int) ([]float64, bool) {
	f := strings.FieldsFunc(s, func(r rune) bool { return strings.ContainsRune(",， []()", r) })
	if len(f) != n {
		return nil, false
	}
	out := make([]float64, n)
	for i, x := range f {
		v, err := strconv.ParseFloat(x, 64)
		if err != nil || v < 0 || v > 1000 {
			return nil, false
		}
		out[i] = v / 1000
	}
	return out, true
}

func (t *Turn) part(s string) (*Part, string) {
	if v, ok := numbers(s, 4); ok && v[2]-v[0] >= 0.02 && v[3]-v[1] >= 0.02 {
		return &Part{L: v[0], T: v[1], R: v[2], B: v[3]}, ""
	}
	x, why := t.thing(s)
	if x == nil {
		return nil, why
	}
	// Some room around it.
	return &Part{L: max(0, x.X-0.05), T: max(0, x.Y-0.05), R: min(1, x.X+x.W+0.05), B: min(1, x.Y+x.H+0.05)}, ""
}

// place is where a move goes, in the whole window, and the picture it was
// read from.
type place struct {
	at   act.Point
	from *pic
	name *act.Thing
}

func (t *Turn) place(s string) (place, string) {
	s = strings.TrimSpace(s)
	last := &t.pics[len(t.pics)-1]
	for i := range t.pics {
		if t.pics[i].part == nil && !t.pics[i].old {
			last = &t.pics[i]
		}
	}
	if len(s) > 2 && s[0] >= 'A' && s[0] <= 'Z' && (s[1] == ':' || strings.HasPrefix(s[1:], "：")) {
		i := slices.IndexFunc(t.pics, func(p pic) bool { return p.name == s[:1] })
		if i < 0 {
			return place{}, "图 " + s[:1] + " 不是最近两张里的，再看一次"
		}
		last, s = &t.pics[i], strings.TrimLeft(s[1:], ":：")
	}
	if v, ok := numbers(s, 2); ok {
		p := act.Point{X: v[0], Y: v[1]}
		if q := last.part; q != nil {
			p = act.Point{X: q.L + p.X*(q.R-q.L), Y: q.T + p.Y*(q.B-q.T)}
		}
		if p.X <= 0 || p.Y <= 0 || p.X >= 1 || p.Y >= 1 {
			return place{}, "那里在窗口的边上或外面"
		}
		return place{at: p, from: last}, ""
	}
	if s == "" {
		return place{}, "没写在哪里"
	}
	x, why := t.thing(s)
	if x == nil {
		return place{}, why
	}
	return place{at: x.Middle(), from: last, name: x}, ""
}

func near(a, b act.Point) bool {
	dx, dy := a.X-b.X, a.Y-b.Y
	return dx*dx+dy*dy < 0.03*0.03
}
