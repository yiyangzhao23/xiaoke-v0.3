// The proxy that a request goes through, as the system has it.

package desktop

import (
	"context"
	"net"
	"net/http"
	"net/url"
	"os/exec"
	"path"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Proxy is the way out for a request: the one in the Mac's network settings,
// which every browser takes, too. A program that was opened from the Finder
// has to ask for it. Elsewhere, and if it is set, the environment tells.
func Proxy(r *http.Request) (*url.URL, error) {
	if u, err := http.ProxyFromEnvironment(r); u != nil || err != nil || runtime.GOOS != "darwin" {
		return u, err
	}
	return proxyIn(settings.now(), r.URL.Hostname()), nil
}

// settings are what the Mac says of its proxies. They are read again after a
// while: the player may turn one on while she runs.
var settings network

type network struct {
	mu   sync.Mutex
	at   time.Time
	says string
}

func (n *network) now() string {
	n.mu.Lock()
	defer n.mu.Unlock()
	if time.Since(n.at) > 10*time.Second {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		if out, err := exec.CommandContext(ctx, "/usr/sbin/scutil", "--proxy").Output(); err == nil {
			n.says = string(out)
		}
		n.at = time.Now()
	}
	return n.says
}

// proxyIn finds the way to a host in what scutil prints, nil for the direct
// one. All that she asks for outside is https. A script that chooses the
// proxy (PAC) is not followed.
func proxyIn(says, host string) *url.URL {
	if ip := net.ParseIP(host); host == "localhost" || ip != nil && ip.IsLoopback() {
		return nil
	}
	set := map[string]string{}
	for _, line := range strings.Split(says, "\n") {
		name, value, _ := strings.Cut(strings.TrimSpace(line), " : ")
		if _, err := strconv.Atoi(name); err != nil {
			set[name] = value
		} else if direct, _ := path.Match(value, host); direct { // in ExceptionsList
			return nil
		}
	}
	for _, way := range [][2]string{{"HTTPS", "http"}, {"SOCKS", "socks5"}} {
		if kind := way[0]; set[kind+"Enable"] == "1" && set[kind+"Proxy"] != "" {
			return &url.URL{Scheme: way[1], Host: net.JoinHostPort(set[kind+"Proxy"], set[kind+"Port"])}
		}
	}
	return nil
}
