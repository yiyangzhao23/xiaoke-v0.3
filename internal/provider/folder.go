// Answers from files, in place of a model that writes movements: a person can
// write them, and nothing is paid.

package provider

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"unicode"
)

// byHand answers from a folder: NAME.json is the first answer to a request that
// has the name in it, or one of the "also" in the file; NAME.2.json is the
// answer to what comes back, and so on. After the last one it is content.
func byHand(folder string, messages []any) (Reply, error) {
	var asked string
	round := 1
	for _, m := range messages {
		m, _ := m.(map[string]any)
		switch text, _ := m["content"].(string); m["role"] {
		case "assistant":
			round++
		case "user":
			if asked == "" {
				asked = lettersOf(text)
			}
		}
	}
	files, err := filepath.Glob(filepath.Join(folder, "*.json"))
	if err != nil {
		return Reply{}, err
	}
	best, long := "", 0
	for _, f := range files {
		name := strings.TrimSuffix(f, ".json")
		if filepath.Ext(name) != "" { // a later round
			continue
		}
		var a struct{ Also []string }
		b, _ := os.ReadFile(f)
		_ = json.Unmarshal(b, &a)
		for _, n := range append(a.Also, filepath.Base(name)) {
			if n = lettersOf(n); len(n) > long && strings.Contains(asked, n) {
				best, long = name, len(n)
			}
		}
	}
	if best == "" {
		return Reply{}, errors.New("nothing in the folder is about that")
	}
	file := best + ".json"
	if round > 1 {
		file = fmt.Sprintf("%s.%d.json", best, round)
	}
	b, err := os.ReadFile(file)
	if errors.Is(err, os.ErrNotExist) {
		b, err = []byte(`{"ok":true}`), nil
	}
	return Reply{Text: string(b), Model: "by hand"}, err
}

func lettersOf(s string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			return unicode.ToLower(r)
		}
		return -1
	}, s)
}
