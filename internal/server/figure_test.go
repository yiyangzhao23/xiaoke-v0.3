package server

import (
	"io"
	"net/http"
	"testing"
	"time"
)

func TestOwnAvatarAndQuitting(t *testing.T) {
	gone := make(chan bool, 1)
	s, call, _ := opened(t, func(s *Server) {
		s.Files = &Files{}
		s.Quit = func() { gone <- true }
	})
	if r := call("PUT", "/api/avatar?name=x.vrm", "not a model"); r.StatusCode != http.StatusBadRequest || s.ownAvatar() {
		t.Error("took any file", r.StatusCode)
	}
	if r := call("PUT", "/api/avatar?name=x.vrm", "glTF and more"); r.StatusCode != http.StatusNoContent {
		t.Error(r.StatusCode)
	}
	if b, _ := io.ReadAll(call("GET", "/avatar.vrm", "").Body); string(b) != "glTF and more" || s.Chosen.Get().Avatar != "x.vrm" {
		t.Error("another model came back")
	}
	call("POST", "/api/quit", "")
	select {
	case <-gone:
	case <-time.After(2 * time.Second):
		t.Error("still there")
	}
}
