// Package recognizer is the table of what can turn speech into text on this
// computer: a name, where its files come from, and what each of them is. Which
// one she uses is the id of a model with the service "here" in
// internal/provider/models.json. They are fetched by internal/fetch and run by
// internal/ear.
package recognizer

import (
	"embed"
	"encoding/json"
	"path"
	"slices"
)

// Recognizer is one line of the table.
type Recognizer struct {
	Name    string          `json:"name"`
	Kind    string          `json:"kind"` // how internal/ear opens it
	URL     string          `json:"url"`  // a .tar.bz2
	SHA256  string          `json:"sha256"`
	Size    int64           `json:"size"`
	Files   map[string]File `json:"files"`             // by what they are to the recognizer
	Licence string          `json:"licence,omitempty"` // in licences/, if the archive has none
	Note    []string        `json:"note,omitempty"`    // for a reader
}

// File is one of its files.
type File struct {
	Name string `json:"name"`
	Size int64  `json:"size"`
}

//go:embed recognizers.json licences
var files embed.FS

var all = func() (list []Recognizer) {
	b, err := files.ReadFile("recognizers.json")
	if err == nil {
		err = json.Unmarshal(b, &list)
	}
	if err != nil {
		panic(err) // it is part of the program
	}
	return list
}()

// Named finds one.
func Named(name string) (Recognizer, bool) {
	i := slices.IndexFunc(all, func(r Recognizer) bool { return r.Name == name })
	if i < 0 {
		return Recognizer{}, false
	}
	return all[i], true
}

// Names are all there are.
func Names() (names []string) {
	for _, r := range all {
		names = append(names, r.Name)
	}
	return names
}

// Beside are the files that go with the recognizer's own: its licence.
func (r Recognizer) Beside() map[string][]byte {
	if r.Licence == "" {
		return nil
	}
	b, err := files.ReadFile(path.Join("licences", r.Licence))
	if err != nil {
		panic(err) // it is part of the program
	}
	return map[string][]byte{"LICENSE": b}
}
