package desktop

import "testing"

func TestTheWayOutIsTheOneOfTheMac(t *testing.T) {
	const both = `<dictionary> {
  ExceptionsList : <array> {
    0 : *.local
    1 : 169.254/16
    2 : *.intra.example
  }
  FTPPassive : 1
  HTTPEnable : 1
  HTTPPort : 7890
  HTTPProxy : 127.0.0.1
  HTTPSEnable : 1
  HTTPSPort : 7890
  HTTPSProxy : 127.0.0.1
  SOCKSEnable : 1
  SOCKSPort : 7891
  SOCKSProxy : 127.0.0.1
}
`
	const socks = "<dictionary> {\n  HTTPSEnable : 0\n  HTTPSPort : 7890\n  HTTPSProxy : 127.0.0.1\n  SOCKSEnable : 1\n  SOCKSPort : 7891\n  SOCKSProxy : ::1\n}\n"
	const none = "<dictionary> {\n  FTPPassive : 1\n}\n"
	for _, x := range []struct{ says, host, want string }{
		{both, "openrouter.ai", "http://127.0.0.1:7890"},
		{socks, "openrouter.ai", "socks5://[::1]:7891"},
		{none, "openrouter.ai", ""},
		{"", "openrouter.ai", ""},
		{both, "a.intra.example", ""},
		{both, "127.0.0.1", ""},
		{both, "localhost", ""},
	} {
		got := ""
		if u := proxyIn(x.says, x.host); u != nil {
			got = u.String()
		}
		if got != x.want {
			t.Errorf("%s: %q, want %q", x.host, got, x.want)
		}
	}
}
