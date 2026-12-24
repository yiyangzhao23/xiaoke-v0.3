// Package wire is all that the program and her page say to each other, each
// thing as one type:
//
//	to_page.go    what the program tells the page, over the socket
//	from_page.go  what the page tells the program, over the socket
//	http.go       what the page asks for besides that: settings, files, the key
//	panel.go      what the developer's panel is told
//	binary.go     sound and pictures, which do not go as JSON
//	values.go     what some of the texts can be
//
// The page has the same types in page/src/program/messages.ts. That file is
// written from this package. After a change here:
//
//	go test ./internal/wire -update
package wire

import (
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
)

// Message is one thing that is said over the socket. Kind is its "type" there.
type Message interface{ Kind() string }

// Encode writes a message as the other side reads it.
func Encode(m Message) ([]byte, error) {
	b, err := json.Marshal(m)
	if err != nil {
		return nil, err
	}
	head := `{"type":` + strconv.Quote(m.Kind())
	if len(b) > len("{}") {
		head += ","
	}
	return append([]byte(head), b[1:]...), nil
}

// ErrUnknown is said of a message that this program does not know. It may be
// left out: the page is then newer than the program.
var ErrUnknown = errors.New("no such message")

// Read reads what the page says.
func Read(data []byte) (Message, error) {
	var head struct {
		Type string `json:"type"`
	}
	if err := json.Unmarshal(data, &head); err != nil {
		return nil, err
	}
	read, ok := fromPage[head.Type]
	if !ok {
		return nil, fmt.Errorf("%w: %q", ErrUnknown, head.Type)
	}
	return read(data)
}

// as reads a message of one type.
func as[M Message](data []byte) (Message, error) {
	var m M
	err := json.Unmarshal(data, &m)
	return m, err
}
