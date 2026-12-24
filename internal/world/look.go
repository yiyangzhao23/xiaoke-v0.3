// The tool "look": the window or the player's camera, as a picture for her.

package world

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"xiaoke/internal/companion"
	"xiaoke/internal/tool"
	"xiaoke/internal/world/frame"
)

// First is the picture a turn begins with: the same as look without anything.
func (w *World) First(ctx context.Context) tool.Result { return w.look(ctx, nil) }

const notShared = "什么都没看见：对方没有给你看窗口。要看的话，请对方点“陪我玩”，选好窗口。"

// mostAgo is how many seconds back she can look.
const mostAgo = int(companion.Kept / time.Second)

// look gives her a picture, and with it what the system and the program know.
func (w *World) look(ctx context.Context, args json.RawMessage) tool.Result {
	var l Look
	ignored := read(args, &l)
	t := turnOf(ctx)
	if t == nil {
		return tool.Result{Text: "这会儿不能看。"}
	}
	s := w.Shared()
	if s.Camera && (l.Of == "camera" || l.Of == "" && !s.On) {
		return w.face(ctx, t, l, ignored)
	}
	switch {
	case l.Of == "camera":
		return tool.Result{Text: "什么都没看见：对方的摄像头没有开。要看对方，请对方点“开摄像头”。", Ignored: ignored}
	case !s.On:
		return tool.Result{Text: notShared, Ignored: ignored}
	case !t.sees():
		return tool.Result{Text: "没看：这会儿是程序叫的你，和对方的窗口没有关系。", Ignored: ignored}
	case s.Black:
		return tool.Result{Text: "传过来的画面是黑的，什么都看不见。请对方把游戏换成窗口模式。", Ignored: ignored}
	}
	var part *Part
	if l.Part != "" {
		p, why := t.part(l.Part)
		if why != "" {
			ignored = append(ignored, l.Part)
		}
		part = p
	}
	p, text, why := w.take(ctx, t, l, part)
	if why != "" {
		return tool.Result{Text: why, Ignored: ignored}
	}
	if part != nil {
		text = fmt.Sprintf("图 %s：放大的一块，窗口的 %.0f,%.0f 到 %.0f,%.0f。点这张图里的地方，写 \"%s:x,y\"。", p.name,
			part.L*1000, part.T*1000, part.R*1000, part.B*1000, p.name)
	} else if l.Ago == 0 {
		if t.job != nil { // before that we have no window to ask about
			t.list, _ = w.Hands.Things(ctx, t.job.window)
			text += listed(t.list)
		}
	}
	if w.Counted != nil {
		text += w.Counted()
	}
	return tool.Result{Text: text, Pictures: []tool.Picture{{What: "图 " + p.name + "，对方给你看的窗口", JPEG: p.jpeg, Fine: true}}, Ignored: ignored}
}

// take gets the picture and names it, or says why there is none.
func (w *World) take(ctx context.Context, t *Turn, l Look, part *Part) (p pic, text, why string) {
	if l.Ago > 0 {
		b, age := w.Earlier(time.Duration(min(l.Ago, mostAgo)) * time.Second)
		if b == nil {
			return pic{}, "", fmt.Sprintf("没有那么早的画面，只留最近 %d 秒。", mostAgo)
		}
		if part != nil {
			b = frame.Cut(b, *part)
		}
		p = t.give(pic{jpeg: b, part: part, old: true})
		return p, fmt.Sprintf("图 %s：%d 秒前的窗口，比较小。", p.name, int(age.Seconds()+0.5)), ""
	}
	b, err := w.Picture(ctx, part)
	if err != nil {
		return pic{}, "", "没拿到画面，可以再看一次。"
	}
	p = t.give(pic{jpeg: b, part: part})
	return p, fmt.Sprintf("图 %s：此刻的窗口。", p.name), ""
}

// face is the player as the camera shows them now. It has no letter: nothing
// can be clicked there. It is taken only for what the player said: that is what
// the page promises (page/src/texts/sees.ts), whatever else may wake her.
func (w *World) face(ctx context.Context, t *Turn, l Look, ignored []string) tool.Result {
	if !t.Asked {
		return tool.Result{Text: "没看：摄像头只在对方跟你说话的时候看，这会儿是程序叫的你。", Ignored: ignored}
	}
	var part *Part
	if l.Part != "" {
		if v, ok := numbers(l.Part, 4); ok && v[2]-v[0] >= 0.02 && v[3]-v[1] >= 0.02 {
			part = &Part{L: v[0], T: v[1], R: v[2], B: v[3]}
		} else {
			ignored = append(ignored, l.Part)
		}
	}
	b, err := w.Face(ctx, part)
	if err != nil {
		return tool.Result{Text: "摄像头没有给出画面，可以再看一次。", Ignored: ignored}
	}
	return tool.Result{Text: "对方的摄像头此刻的样子，比刚才那张清楚。", Pictures: []tool.Picture{{What: "对方的摄像头，此刻", JPEG: b, Fine: true}}, Ignored: ignored}
}
