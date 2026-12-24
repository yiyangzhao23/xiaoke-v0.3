package main

import (
	"context"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"time"

	"xiaoke/internal/desktop"
	"xiaoke/internal/server"
)

// untilQuit ends when the program is interrupted, or when stop is called.
func untilQuit() (ctx context.Context, stop context.CancelFunc) {
	return signal.NotifyContext(context.Background(), os.Interrupt)
}

// listen takes the port, which also shows whether she runs already.
func listen(o options, fail func(...any)) (net.Listener, int) {
	listener, port, err := server.Listen(o.port)
	if err != nil {
		if inApp() {
			fail("可能她已经开着了：看看有没有她的窗口，在设置里点“退出小可”，再打开一次。还不行就重启电脑。")
		}
		log.Fatalf("无法监听 127.0.0.1:%d：%v（可用 -port 0 自动选择端口）", o.port, err)
	}
	return listener, port
}

// show says where her page is, and opens it. reopen gets what opens it again.
func show(o options, s *server.Server, reopen func(func()), stop func()) {
	address := func() string { return fmt.Sprintf("http://127.0.0.1:%d/?t=%s", s.Port, s.NewLink()) }
	link := address()
	if o.urlFile != "" {
		if err := os.WriteFile(o.urlFile, []byte(link+"\n"), 0o600); err != nil {
			log.Fatal(err)
		}
	}
	fmt.Println("小可已启动。用浏览器打开：")
	fmt.Println(link)
	fmt.Println("按 Ctrl+C 退出。")
	if !o.open {
		return
	}
	window := func(link string) {
		if err := openWindow(link); err != nil {
			if err == errNoBrowser {
				stop()
				return
			}
			_ = desktop.OpenLocal(link)
		}
	}
	go window(link)
	reopen(func() { window(address()) })
}

// run answers the page until ctx ends. When nobody has had her page open for as
// long as idle, she goes too.
func run(ctx context.Context, listener net.Listener, s *server.Server, idle time.Duration, stop func()) {
	srv := &http.Server{Handler: s.Handler(), ReadHeaderTimeout: 10 * time.Second}
	go func() {
		for ctx.Err() == nil && idle > 0 {
			if s.Idle() > idle {
				stop()
			}
			time.Sleep(time.Second)
		}
	}()
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		srv.Shutdown(shutdown)
	}()
	if err := srv.Serve(listener); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
