package server

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"

	"xiaoke/internal/keystore"
	"xiaoke/internal/provider"
	"xiaoke/internal/wire"
)

// setKey stores the key and answers only where it went. The key is never
// returned or logged.
func (s *Server) setKey(w http.ResponseWriter, r *http.Request) {
	var in wire.NewKey
	if r.Header.Get("Content-Type") != "application/json" || json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&in) != nil {
		problem(w, http.StatusBadRequest, badRequest)
		return
	}
	key := strings.TrimSpace(in.Key)
	// Without an answer from the service the key is taken as it is.
	if s.Check != nil && keystore.Valid(key) {
		left, err := s.Check(r.Context(), key)
		if refused(err) {
			problem(w, http.StatusBadRequest, "这个 Key 用不了。")
			return
		}
		if left != nil && *left <= 0 {
			problem(w, http.StatusPaymentRequired, "这把 Key 的额度用完了。")
			return
		}
	}
	where, err := s.Keys.Set(key)
	if err == keystore.ErrInvalid {
		problem(w, http.StatusBadRequest, err.Error())
		return
	}
	if err != nil {
		problem(w, http.StatusInternalServerError, "无法保存 Key")
		return
	}
	reply(w, http.StatusOK, wire.KeyKept{Store: where})
	s.prepare()
}

// keyLeft answers what the stored key may still spend, in dollars: null when
// it has no limit of its own, or when the service does not say.
func (s *Server) keyLeft(w http.ResponseWriter, r *http.Request) {
	var left *float64
	if key, err := s.Keys.Key(); err == nil && s.Check != nil {
		left, _ = s.Check(r.Context(), key)
	}
	reply(w, http.StatusOK, wire.KeyLeft{Left: left})
}

// prepare has her fixed lines made in advance, once there is a key. It is
// tried again on every connection until it has worked.
func (s *Server) prepare() {
	if l, ok := s.Providers.(interface{ Prepare(context.Context) error }); ok && s.Keys.Status().State == string(wire.Present) {
		go func() { _ = l.Prepare(context.Background()) }()
	}
}

// clearKey forgets the key.
func (s *Server) clearKey(w http.ResponseWriter, r *http.Request) {
	if err := s.Keys.Clear(); err != nil {
		problem(w, http.StatusInternalServerError, clearFailure(err))
		return
	}
	reply(w, http.StatusOK, wire.KeyKept{})
}

// clearFailure says in Chinese which store still may hold the key.
func clearFailure(err error) string {
	var e *keystore.ClearError
	if !errors.As(err, &e) {
		return "清除 Key 失败。"
	}
	var parts []string
	for _, store := range e.Stores {
		switch store {
		case "keychain":
			parts = append(parts, "系统钥匙串里的 Key 没能删除")
		case "file":
			parts = append(parts, "本机 Key 文件没能删除")
		}
	}
	return strings.Join(parts, "，") + "。Key 可能仍然保存着，请稍后再试。"
}

// refused says that the service itself turned a key down.
func refused(err error) bool {
	var e *provider.Error
	return errors.As(err, &e) && e.Kind == provider.KindAuth
}
