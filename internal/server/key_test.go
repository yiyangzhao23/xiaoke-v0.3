package server

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"syscall"
	"testing"

	"github.com/godbus/dbus/v5"
	"github.com/zalando/go-keyring"
	"xiaoke/internal/provider"
)

func TestKeyIsNeverReturned(t *testing.T) {
	s, ts, host := serve(t)
	cookie := strings.Split(request(t, "GET", ts.URL+"/?t="+s.NewLink(), host, "", "", nil).Header.Get("Set-Cookie"), ";")[0]
	origin := "http://" + host
	r := request(t, "PUT", ts.URL+"/api/key", host, origin, cookie, strings.NewReader(`{"key":"`+testKey+`"}`))
	body, _ := io.ReadAll(r.Body)
	if r.StatusCode != 200 || bytes.Contains(body, []byte(testKey)) || !bytes.Contains(body, []byte(`"store":"file"`)) {
		t.Fatal(r.StatusCode, string(body))
	}
	r = request(t, "GET", ts.URL+"/api/settings", host, "", cookie, nil)
	body, _ = io.ReadAll(r.Body)
	if bytes.Contains(body, []byte(testKey)) || !bytes.Contains(body, []byte(`"state":"present"`)) {
		t.Fatal(string(body))
	}
	if k, _ := s.Keys.Key(); k != testKey {
		t.Fatal("not stored")
	}
	if r := request(t, "PUT", ts.URL+"/api/key", host, origin, cookie, strings.NewReader(`{"key":"bad key"}`)); r.StatusCode != 400 {
		t.Fatal("invalid key", r.StatusCode)
	}
	if r := request(t, "DELETE", ts.URL+"/api/key", host, origin, cookie, nil); r.StatusCode != 200 || s.Keys.Where() != "" {
		t.Fatal("clear")
	}
}

func TestATypedKeyIsCheckedBeforeItIsKept(t *testing.T) {
	says, body := http.StatusUnauthorized, ""
	service := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(says)
		io.WriteString(w, body)
	}))
	defer service.Close()
	s, call, _ := opened(t, func(s *Server) { s.Check = (&provider.Client{Base: service.URL}).Check })
	put := func() int { return call("PUT", "/api/key", `{"key":"`+testKey+`"}`).StatusCode }
	if put() != http.StatusBadRequest || s.Keys.Status().State != "absent" {
		t.Error("a key the service refuses was kept")
	}
	says, body = http.StatusOK, `{"data":{"limit":5,"limit_remaining":0}}`
	if put() != http.StatusPaymentRequired || s.Keys.Status().State != "absent" {
		t.Error("a key that is used up was taken")
	}
	body = `{"data":{"limit":5,"limit_remaining":4.87}}`
	if put() != http.StatusOK || s.Keys.Status().State != "present" {
		t.Error("a good key was not kept")
	}
	if b, _ := io.ReadAll(call("GET", "/api/key", "").Body); strings.TrimSpace(string(b)) != `{"left":4.87}` {
		t.Errorf("left: %s", b)
	}
	body = `{"data":{"limit":null,"limit_remaining":null}}`
	if b, _ := io.ReadAll(call("GET", "/api/key", "").Body); strings.TrimSpace(string(b)) != `{"left":null}` {
		t.Errorf("without a limit: %s", b)
	}
	if err := s.Keys.Clear(); err != nil {
		t.Fatal(err)
	}
	service.Close()
	if put() != http.StatusOK || s.Keys.Status().State != "present" {
		t.Error("without the network the key was lost")
	}
}

// A store that cannot be cleared is named, in Chinese, and never reported
// as cleared.
func TestClearFailureNamesTheStore(t *testing.T) {
	s, ts, host := serve(t)
	cookie := strings.Split(request(t, "GET", ts.URL+"/?t="+s.NewLink(), host, "", "", nil).Header.Get("Set-Cookie"), ";")[0]
	origin := "http://" + host
	clear := func() (int, string) {
		r := request(t, "DELETE", ts.URL+"/api/key", host, origin, cookie, nil)
		body, _ := io.ReadAll(r.Body)
		return r.StatusCode, string(body)
	}
	// A file path that is a non-empty directory cannot be removed.
	dir := t.TempDir()
	s.Keys.File = dir
	os.WriteFile(filepath.Join(dir, "x"), nil, 0o600)
	if code, body := clear(); code != 500 || !strings.Contains(body, "本机 Key 文件没能删除") || strings.Contains(body, "钥匙串") {
		t.Fatal(code, body)
	}
	// A keychain that answers with an error fails too, and both failures
	// are named.
	s.Keys.Keyring = true
	keyring.MockInitWithError(dbus.Error{Name: "org.freedesktop.DBus.Error.AccessDenied", Body: []any{"locked"}})
	if code, body := clear(); code != 500 || !strings.Contains(body, "系统钥匙串里的 Key 没能删除") || !strings.Contains(body, "本机 Key 文件没能删除") {
		t.Fatal(code, body)
	}
	// Missing entries count as cleared.
	keyring.MockInit()
	s.Keys.File = filepath.Join(t.TempDir(), "none")
	if code, body := clear(); code != 200 {
		t.Fatal(code, body)
	}
}

// A first launch with no keychain service: no key, and the page is told
// that a saved key will go to the file. Clearing succeeds.
func TestSettingsUnavailableKeychain(t *testing.T) {
	s, ts, host := serve(t)
	cookie := strings.Split(request(t, "GET", ts.URL+"/?t="+s.NewLink(), host, "", "", nil).Header.Get("Set-Cookie"), ";")[0]
	s.Keys.Keyring = true
	// Each platform's own way of saying so; see keystore's tests.
	var none error = dbus.Error{Name: "org.freedesktop.DBus.Error.ServiceUnknown", Body: []any{"no secrets"}}
	switch runtime.GOOS {
	case "darwin":
		none = exec.ErrNotFound
	case "windows":
		none = syscall.Errno(1312) // ERROR_NO_SUCH_LOGON_SESSION
	}
	keyring.MockInitWithError(none)
	body, _ := io.ReadAll(request(t, "GET", ts.URL+"/api/settings", host, "", cookie, nil).Body)
	if st := s.Keys.Status(); !bytes.Contains(body, []byte(`"state":"absent"`)) || !st.KeychainUnavailable || st.Unreadable != nil {
		t.Fatal(string(body), st)
	}
	res := request(t, "DELETE", ts.URL+"/api/key", host, ts.URL, cookie, nil)
	if res.StatusCode != 200 {
		b, _ := io.ReadAll(res.Body)
		t.Fatal(res.StatusCode, string(b))
	}
}

// Settings report an unreadable store as unknown, never as no key.
func TestSettingsUnknownOnReadError(t *testing.T) {
	s, ts, host := serve(t)
	cookie := strings.Split(request(t, "GET", ts.URL+"/?t="+s.NewLink(), host, "", "", nil).Header.Get("Set-Cookie"), ";")[0]
	check := func(what, store string) {
		body, _ := io.ReadAll(request(t, "GET", ts.URL+"/api/settings", host, "", cookie, nil).Body)
		if st := s.Keys.Status(); !bytes.Contains(body, []byte(`"state":"unknown"`)) || !slices.Equal(st.Unreadable, []string{store}) {
			t.Fatal(what, string(body), st)
		}
	}
	// A directory at the file's path cannot be read on any platform.
	s.Keys.File = t.TempDir()
	check("directory", "file")
	// Windows has no mode bits to deny a read, and root reads any file.
	if runtime.GOOS != "windows" && os.Geteuid() != 0 {
		dir := filepath.Join(t.TempDir(), "x")
		os.MkdirAll(dir, 0o700)
		s.Keys.File = filepath.Join(dir, "k")
		os.WriteFile(s.Keys.File, []byte(testKey), 0o000)
		os.Chmod(dir, 0o500)
		t.Cleanup(func() { os.Chmod(dir, 0o700) })
		check("mode 000", "file")
	}
	// A keychain that answered with a denial, on every platform.
	s.Keys.File = filepath.Join(t.TempDir(), "none")
	s.Keys.Keyring = true
	keyring.MockInitWithError(dbus.Error{Name: "org.freedesktop.DBus.Error.AccessDenied", Body: []any{"locked"}})
	check("keychain", "keychain")
}
