package main

import (
	"context"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"slices"

	"xiaoke/body"
	"xiaoke/internal/act"
	"xiaoke/internal/book"
	"xiaoke/internal/companion"
	"xiaoke/internal/compose"
	"xiaoke/internal/mind"
	"xiaoke/internal/provider"
	"xiaoke/internal/talk"
	"xiaoke/internal/talk/lines"
	"xiaoke/internal/world"
)

// openBook opens what she has learnt. Without it, which is nil, she has what she
// had from the beginning.
func openBook(o options) *book.Book {
	learnt, err := book.Open(filepath.Join(o.data, "book"), body.Skills)
	if err != nil {
		log.Print("her book: ", err)
		return nil
	}
	if err := learnt.Bring(body.Pieces()); err != nil {
		log.Print("her book: ", err)
	}
	return learnt
}

// names are those of her movements, which the player may say.
func names(learnt *book.Book) func() []string {
	return func() []string {
		if learnt == nil {
			return body.Names
		}
		return slices.Concat(body.Names, learnt.Names())
	}
}

// parts are what a conversation gets of the models. Each request asks anew which
// one is in use, since the player may choose another in between.
func parts(o options, using *lines.Switch) talk.Parts {
	now := using.Client
	return talk.Parts{
		Providers: using, Open: o.browser, Comma: o.comma, NoStream: !o.stream, Mirror: o.mirror,
		Minds: talk.Minds{
			Quick:   mind.Live(now, func(c *provider.Client) provider.Slot { return c.Talk }),
			Playing: mind.Live(now, func(c *provider.Client) provider.Slot { return c.Play }),
			See:     mind.Live(now, func(c *provider.Client) provider.Slot { return c.See }),
			Attention: func(ctx context.Context, known, words string, about ...mind.Matter) (provider.Decision, error) {
				return mind.NewAttention(now())(ctx, known, words, about...)
			},
		},
		Compose: &compose.Composer{
			Model: func() string { return now().Compose.ID },
			Most:  func() float64 { return now().Compose.Most },
			Ask: func(ctx context.Context, messages []any) (provider.Reply, error) {
				c := now()
				return c.Converse(ctx, c.Compose, "", messages, nil, provider.Heard{})
			},
			Language: body.Whole(),
		},
		Judge: func(ctx context.Context, before, action, pic []byte, f companion.Facts) (companion.Verdict, error) {
			return companion.Judge(ctx, now(), before, action, pic, f)
		},
		Happened: func(ctx context.Context, pic []byte, questions []string) ([]bool, error) {
			return world.Happening(now())(ctx, pic, questions)
		},
		Hinted: func(ctx context.Context, said, answer string) (bool, error) {
			return companion.Hinted(ctx, now(), said, answer)
		},
	}
}

// addHands lets her use the mouse, if the driver is there. It gives what ends that.
func addHands(o options, using *lines.Switch, p *talk.Parts) (closes func()) {
	if _, err := os.Stat(o.driver); err != nil {
		return func() {}
	}
	// Two of them: one answers one question at a time, and the mouse is
	// watched while the other is busy.
	hands, mouse := &act.Driver{Path: o.driver}, &act.Driver{Path: o.driver}
	p.Hands, p.Mouse = hands, mouse
	p.Target = func(ctx context.Context, t world.Target) (world.Verdict, error) {
		return world.Judging(using.Client())(ctx, t)
	}
	if runtime.GOOS == "darwin" {
		p.Permit = (&act.Driver{Path: o.driver}).Permit
	}
	return func() { mouse.Close(); hands.Close() }
}
