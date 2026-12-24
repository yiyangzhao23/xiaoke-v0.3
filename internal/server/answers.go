package server

import (
	"encoding/json"
	"net/http"

	"xiaoke/internal/wire"
)

// reply answers with one of the types of internal/wire.
func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

// problem answers what went wrong, in words for the player.
func problem(w http.ResponseWriter, code int, text string) {
	reply(w, code, wire.Problem{Error: text})
}

// done answers that it is done, and that there is nothing more to say.
func done(w http.ResponseWriter) { w.WriteHeader(http.StatusNoContent) }

const (
	badRequest = "请求格式无效"
	notKept    = "没能存下来。"
)
