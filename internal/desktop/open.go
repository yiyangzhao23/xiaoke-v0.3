// Package desktop is what 小可 needs of the player's system: opening a page, the
// page of the settings for a permission, and the way out to the net.
//   - open.go: which addresses may be opened, and opening one
//   - settings.go: the system's settings for the microphone, the camera, …
//   - proxy.go: the proxy that the system has set
//
// Using the mouse is in internal/act.
package desktop

import (
	"context"
	"errors"
	"net"
	"net/url"
	"os/exec"
	"runtime"
	"strings"
)

// Home is opened when no address is given.
const Home = "https://www.google.com/"

// Destination is the address as it will be opened, or an error: only public
// https addresses are.
func Destination(raw string) (string, error) {
	if raw == "" {
		return Home, nil
	}
	u, err := url.Parse(raw)
	if err != nil || len(raw) > 2048 || strings.ContainsAny(raw, "\\\r\n\t") || u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return "", errors.New("请选择公开 HTTPS 地址")
	}
	host := strings.TrimSuffix(strings.ToLower(u.Hostname()), ".")
	if !strings.Contains(host, ".") || net.ParseIP(host) != nil || strings.HasSuffix(host, ".localhost") || strings.HasSuffix(host, ".local") || strings.HasSuffix(host, ".internal") || strings.HasSuffix(host, ".ts.net") {
		return "", errors.New("请选择公开 HTTPS 地址")
	}
	return u.String(), nil
}

// Open opens a public page in the player's browser.
func Open(ctx context.Context, raw string) error {
	target, err := Destination(raw)
	if err != nil {
		return err
	}
	switch runtime.GOOS {
	case "darwin":
		return exec.CommandContext(ctx, "/usr/bin/open", target).Run()
	case "windows":
		return exec.CommandContext(ctx, "rundll32.exe", "url.dll,FileProtocolHandler", target).Run()
	case "linux":
		return exec.CommandContext(ctx, "xdg-open", target).Run()
	default:
		return errors.New("当前系统不支持桌面助手")
	}
}

// OpenLocal opens the product's own loopback page. Only an
// http://127.0.0.1 address is accepted.
func OpenLocal(raw string) error {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "http" || u.Hostname() != "127.0.0.1" {
		return errors.New("not a local page")
	}
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.Command("/usr/bin/open", u.String())
	case "windows":
		cmd = exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", u.String())
	case "linux":
		cmd = exec.Command("xdg-open", u.String())
	default:
		return errors.New("unsupported system")
	}
	return cmd.Run()
}
