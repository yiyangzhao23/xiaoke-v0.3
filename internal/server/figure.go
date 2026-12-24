package server

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
)

const biggestAvatar = 120 << 20

// setAvatar keeps the player's own model on this computer.
func (s *Server) setAvatar(w http.ResponseWriter, r *http.Request) {
	name := r.URL.Query().Get("name")
	head := make([]byte, 4)
	if _, err := io.ReadFull(r.Body, head); err != nil || string(head) != "glTF" || name == "" {
		problem(w, http.StatusBadRequest, "这个文件不是能用的人物形象。")
		return
	}
	part := s.OwnAvatar + ".part"
	err := os.MkdirAll(filepath.Dir(part), 0o700)
	if err == nil {
		var f *os.File
		if f, err = os.OpenFile(part, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600); err == nil {
			_, err = f.Write(head)
			if err == nil {
				_, err = io.Copy(f, http.MaxBytesReader(w, r.Body, biggestAvatar))
			}
			if e := f.Close(); err == nil {
				err = e
			}
		}
	}
	if err == nil {
		err = os.Rename(part, s.OwnAvatar)
	}
	if err != nil {
		os.Remove(part)
		problem(w, http.StatusInternalServerError, "没能存下这个文件。")
		return
	}
	b, _ := json.Marshal(map[string]string{"avatar": name})
	_, _ = s.Chosen.Set(b)
	done(w)
}

// ownAvatar says whether she looks as the player's own model does.
func (s *Server) ownAvatar() bool {
	if s.Chosen == nil || s.Chosen.Get().Avatar == "" {
		return false
	}
	_, err := os.Stat(s.OwnAvatar)
	return err == nil
}

// avatar answers with her figure.
func (s *Server) avatar(w http.ResponseWriter, r *http.Request) {
	path := s.Files.Avatar.Path
	if s.ownAvatar() {
		path = s.OwnAvatar
	} else if !s.Files.Avatar.Have() {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "model/gltf-binary")
	http.ServeFile(w, r, path)
}
