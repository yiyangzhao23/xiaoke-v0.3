// Command xiaoke is 小可's program: it serves her page on this computer, keeps the
// key, and holds the conversation. Begin with serve in this file, which says in
// which order everything is made.
//
//	main.go    what runs, in order
//	flags.go   what can be said when starting her
//	models.go  the key, the models and the voice in use
//	ear.go     hearing on this computer, and the files for it
//	parts.go   what a conversation gets: her mind, book, hands and the rest
//	record.go  the record and the trace of talks, if somebody asks for them
//	run.go     listening, opening her window, and ending
//	shell_*.go what is different where she is an app
package main

import (
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"

	"xiaoke/internal/account"
	"xiaoke/internal/desktop"
	"xiaoke/internal/ear"
	"xiaoke/internal/provider"
	"xiaoke/internal/server"
	"xiaoke/internal/settings"
	"xiaoke/internal/spend"
	"xiaoke/internal/talk/journal"
	"xiaoke/page"
)

func main() {
	if child() {
		return
	}
	if !inApp() {
		serve(func(func()) {}, log.Fatal)
		return
	}
	var mu sync.Mutex
	again := func() {}
	runApp(func() {
		if !settled() {
			return
		}
		serve(func(f func()) {
			mu.Lock()
			defer mu.Unlock()
			again = f
		}, func(why ...any) {
			tell("小可没能打开", fmt.Sprint(why...), "知道了", "")
			os.Exit(1)
		})
	}, func() {
		mu.Lock()
		f := again
		mu.Unlock()
		f()
	})
}

// child runs what this program does as a child process of its own, and says
// whether it was started as one.
func child() bool {
	var err error
	switch {
	case len(os.Args) == 3 && os.Args[1] == detectArgument:
		err = ear.ServeDetector(os.Args[2], os.Stdin, os.Stdout)
	case len(os.Args) == 5 && os.Args[1] == earArgument:
		err = ear.Serve(os.Args[2], os.Args[3], os.Args[4], os.Stdin, os.Stdout)
	default:
		return false
	}
	if err != nil {
		os.Exit(1)
	}
	return true
}

// serve runs 小可 until she is told to quit. It hands over what brings her
// window back, and reports what keeps her from starting to fail.
func serve(reopen func(func()), fail func(...any)) {
	http.DefaultTransport.(*http.Transport).Proxy = desktop.Proxy
	o := flags(fail)

	// What the player has chosen, and what it costs.
	keys := openKeys(o, fail)
	chosen := &settings.Chosen{File: filepath.Join(o.data, "settings.json")}
	purse := &spend.Purse{File: filepath.Join(o.data, "spend.json"), Cap: func() float64 { return chosen.Get().HourCap }}
	meter := &provider.Awaited{Meter: purse}
	models := openModels(o, keys)
	panel := &journal.Panel{Books: purse.Sum}
	log.SetOutput(io.MultiWriter(panel, os.Stderr))

	// Her book, her ears and her voice.
	learnt := openBook(o)
	hearing := openEars(o, models, names(learnt))
	defer hearing.close()
	client := &provider.Client{Base: o.apiBase, Ear: hearing.hear, Meter: meter, Told: panel.Request}
	models.Like = *client
	voice := openVoice(o, models)

	// The page, and what a conversation gets.
	listener, port := listen(o, fail)
	ctx, stop := untilQuit()
	defer stop()
	s := &server.Server{Port: port, Static: page.Files(), Quit: stop,
		Keys: keys, Check: client.Check, SignIn: signIn(o), Spent: purse.Sum, Chosen: chosen, Models: models,
		Files: hearing.files, OwnAvatar: filepath.Join(o.data, "avatar-own.vrm")}
	s.Parts = parts(o, voice)
	s.Book, s.Watch, s.Speaking = learnt, panel, hearing.detector.Speaking
	defer addHands(o, voice, &s.Parts)()
	s.Record = openRecord(o, models, server.PageVersion(s.Static))
	s.Trace = openTrace(o)

	show(o, s, reopen, stop)
	run(ctx, listener, s, o.idle, stop)
	meter.Wait(5 * time.Second)
}

// signIn is the way to a key through the service's own page.
func signIn(o options) *account.SignIn {
	in := account.OpenRouter()
	if o.apiBase != provider.OpenRouter {
		in.Page, in.Exchange = o.apiBase+"/signin-page", o.apiBase+"/auth/keys"
	}
	return in
}
