package talk

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"slices"
	"strings"
	"time"

	"xiaoke/body"
	"xiaoke/internal/book"
	"xiaoke/internal/compose"
	"xiaoke/internal/mind"
	"xiaoke/internal/tool"
	"xiaoke/internal/wire"
)

// learner works out movements that the player has asked for, while the talk goes
// on, and keeps her book. How a movement is made is in internal/compose, what is
// kept is in internal/book.
type learner struct {
	*hub
	ctx      context.Context
	book     *book.Book        // nil: she has none, and learns nothing
	composer *compose.Composer // nil: nobody writes movements
	mayTell  func() bool       // see Parts.MayTell
	practise func(ctx context.Context, line json.RawMessage, program string) (compose.Tried, error)
	news     func(tool.Event)   // for when she may speak next
	wrote    func(compose.Step) // each round, for a person to follow
	mind     interface {
		Learnt(list string)
		Tell(tool.Event)
	}
	at  *learning // the movement that is being worked out, or nil
	did string    // the one from her book that she did last
}

// learning is a movement that is being worked out.
type learning struct {
	words    []string // the player's, that it is about
	talk, of string   // as in its draft
	stop     context.CancelFunc
}

// learnt tells her mind and her body what is in her book.
func (l *learner) learnt() {
	if l.book == nil {
		return
	}
	l.mind.Learnt(l.book.List())
	moves := map[string]json.RawMessage{}
	for name, line := range l.book.Moves() {
		moves[name], _ = json.Marshal(line)
	}
	l.send(wire.Book{Moves: moves})
}

// learn takes up a wish that attention found in the player's words, and says
// whether somebody works on it. If the player has not switched that on, she
// may say so, once and never again. Any goroutine may call it.
func (l *learner) learn(w mind.Wish) (bool, string) {
	if l.book == nil || l.composer == nil {
		return false, ""
	}
	if l.composer.Model() == "" {
		if w.Again || l.mayTell == nil || !l.mayTell() {
			return false, ""
		}
		return false, "对方要的这个动作你还没学过，用你会的尽力做一个。做完可以顺口提一句：在设置里打开“学新动作”，你就能真的把它练会。只提这一句，以后不再提。"
	}
	l.post(func() { l.takesUp(w) })
	return true, ""
}

// knows says whether the player's words name something that she can do.
func (l *learner) knows(words string) bool {
	return book.Named(words, body.Names) || l.book != nil && book.Named(words, l.book.Names())
}

func (l *learner) takesUp(w mind.Wish) {
	d := book.Draft{Words: []string{w.Words}, Talk: w.Talk, At: time.Now()}
	if at := l.at; at != nil {
		at.stop() // the newest wish counts, and one about this one goes with it
		if w.Again {
			d.Words, d.Talk, d.Of = append(slices.Clone(at.words), w.Words), at.talk, at.of
		}
	} else if w.Again {
		has, ok := l.book.Find(l.did)
		if !ok {
			return
		}
		_ = l.book.Heard(has.Name, w.Words)
		d.Of = has.Name
	}
	l.works(d)
}

// goesOn takes up what was left unfinished when the page was closed.
func (l *learner) goesOn() {
	if l.at != nil || l.book == nil || l.composer == nil || l.composer.Model() == "" {
		return
	}
	if d := l.book.Draft(); d != nil {
		l.works(*d)
	}
}

func (l *learner) works(d book.Draft) {
	var has *book.Page
	if p, ok := l.book.Find(d.Of); ok {
		has = &p
	}
	ctx, stop := context.WithCancel(l.ctx)
	at := &learning{words: d.Words, talk: d.Talk, of: d.Of, stop: stop}
	l.at = at
	l.keeps(&d)
	go func() {
		defer stop()
		by := *l.composer
		by.Practise, by.Shown, by.Note = l.practise, l.tries, l.wrote
		by.Keep = func(d book.Draft) {
			l.within(func() {
				if l.at == at {
					l.keeps(&d)
				}
			})
		}
		p, err := by.Make(ctx, d, has)
		l.post(func() {
			if l.at == at && l.ctx.Err() == nil {
				l.at = nil
				l.keeps(nil)
				l.hasLearnt(p, err)
			}
		})
	}()
}

func (l *learner) keeps(d *book.Draft) {
	if err := l.book.Work(d); err != nil {
		log.Print("her book: ", err)
	}
}

func (l *learner) hasLearnt(p book.Page, err error) {
	if err == nil {
		p, err = l.book.Write(p)
	}
	if errors.Is(err, compose.ErrNo) {
		l.mind.Tell(tool.Event{From: "book", Text: "那个动作不合适，你不做。"})
		return
	}
	if err != nil {
		l.mind.Tell(tool.Event{From: "book", Text: "对方要过的那个动作，你私下练了，没练出来。"})
		return
	}
	l.did = p.Name
	l.learnt()
	about := p.Name
	if p.About != "" {
		about += "，" + p.About
	}
	l.news(tool.Event{From: "book", Text: fmt.Sprintf("对方要过的动作，你私下练好了，记住了：%s。写 {\"do\":\"%s\"} 就做。现在做给对方看，随口说一句就好。", about, p.Name)})
}

// forgets takes a movement out of her book, for the player.
func (l *learner) forgets(name string) error {
	if l.book == nil {
		return book.ErrNone
	}
	name, err := l.book.Forget(name)
	if err != nil {
		return err
	}
	if l.did == name {
		l.did = ""
	}
	if at := l.at; at != nil && at.of == name {
		at.stop() // it was to be made better
		l.at = nil
		l.keeps(nil)
	}
	l.learnt()
	return nil
}

// canForget is how she does it when she is asked to.
func (l *learner) canForget() tool.Tool {
	return tool.Tool{Name: "forget",
		About:  "对方明说要你忘掉一个你学会的动作，才用。忘了就没有了。",
		Params: json.RawMessage(`{"type":"object","properties":{"name":{"type":"string","description":"动作的名字"}},"required":["name"]}`),
		Run: func(_ context.Context, args json.RawMessage) tool.Result {
			var a struct{ Name string }
			_ = json.Unmarshal(args, &a)
			err := error(book.ErrNone)
			l.within(func() { err = l.forgets(a.Name) })
			switch {
			case errors.Is(err, book.ErrNone):
				return tool.Result{Text: "你学会的动作里没有“" + a.Name + "”，什么都没忘。"}
			case err != nil:
				return tool.Result{Text: "没忘成：文件删不掉。"}
			}
			return tool.Result{Text: "忘掉了：" + a.Name + "。"}
		}}
}

// tries lets her be seen trying it, small, if she has nothing else to do.
func (l *learner) tries(line json.RawMessage) {
	l.post(func() { l.send(wire.Tries{Line: line}) })
}

// does notes which movement of her book she does.
func (l *learner) does(line string) {
	var x struct {
		Do string `json:"do"`
	}
	if l.book == nil || json.Unmarshal([]byte(line), &x) != nil || x.Do == "" {
		return
	}
	if p, ok := l.book.Find(x.Do); ok && p.By != "given" {
		l.did = p.Name
	}
}

// about is the movement that the player may want otherwise.
func (l *learner) about() string {
	if l.composer == nil || l.composer.Model() == "" {
		return ""
	}
	if l.at != nil {
		return "a first try at what the player asked for: " + strings.Join(l.at.words, " / ")
	}
	return l.did
}

// now is what she has to know of it while she speaks, or "".
func (l *learner) now() string {
	if l.at == nil {
		return ""
	}
	return "你心里还在练对方要的那个动作，练好了程序会告诉你，先别说已经会了。"
}
