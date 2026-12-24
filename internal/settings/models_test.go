package settings

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"xiaoke/internal/provider"
)

// A file written by hand changes the lines it names. One that cannot be right
// is not used at all, and she says what is wrong with it.
func TestThePlayersFileOfModels(t *testing.T) {
	at := func(file string) *Models {
		f := filepath.Join(t.TempDir(), "models.json")
		if err := os.WriteFile(f, []byte(file), 0o600); err != nil {
			t.Fatal(err)
		}
		return &Models{File: f}
	}
	ours := provider.Ours()
	c, wrong := at(`{"places":{"talk":"gemini-flash-lite"}}`).Now()
	if wrong != "" || c.At(provider.Talk).ID != ours.At(provider.Play).ID || c.At(provider.See).ID != ours.At(provider.See).ID {
		t.Error(wrong, c.Places)
	}
	const mine = `"service":"https://a.example/v1","can":["tools","pictures"],"most":0.01`
	c, wrong = at(`{"models":[{"name":"x","id":"m",` + mine + `}],"places":{"see":"x"}}`).Now()
	if wrong != "" || c.At(provider.See).ID != "m" || c.At(provider.Talk).ID != ours.At(provider.Talk).ID {
		t.Error(wrong, c.Places)
	}
	for file, says := range map[string]string{
		`{"places":`:                                      "JSON",
		`{"places":{"tlak":"calm"}}`:                      "tlak",
		`{"places":{"talk":"nobody"}}`:                    "nobody",
		`{"places":{"talk":"jev"}}`:                       "tools",
		`{"models":[{"name":"x","key":"sk-0123456789"}]}`: "key",
		`{"models":[{"name":"x","service":"http://a.example","id":"m","can":["tools"],"most":1}]}`:                                                               "https://",
		`{"models":[{"name":"x","service":"openrouter","id":"m","can":["questions","pictures"],"most":1,"limits":{"needs":0.5}}]}`:                               "care",
		`{"models":[{"name":"x","id":"m",` + mine + `},{"name":"y","id":"m",` + strings.Replace(mine, "a.ex", "b.ex", 1) + `}],"places":{"see":"x","talk":"y"}}`: "Key",
	} {
		c, wrong := at(file).Now()
		if !strings.Contains(wrong, says) || c.At(provider.Talk).ID != ours.At(provider.Talk).ID {
			t.Errorf("%s: %q", file, wrong)
		}
	}
}
