package settings

import (
	"os"
	"path/filepath"
	"testing"

	"xiaoke/internal/wire"
)

// One setting that is none any more takes nothing else with it.
func TestSettingsOfAnEarlierVersion(t *testing.T) {
	file := filepath.Join(t.TempDir(), "settings.json")
	for said, want := range map[string]wire.Prefs{
		`{"place":"gone","level":"quiet","hourCap":0.2,"volume":25,"talk":"auto","met":true}`: {Place: "stage", Level: "quiet", HourCap: 0.2, Volume: 25, Talk: "auto", Met: true},
		`{"place":"room","level":"loudest","hourCap":0.5,"volume":"25"}`:                      {Place: "room", Level: "normal", HourCap: 0.5, Volume: 80, Talk: "hold"},
		`{"hourCap":0.2,`: first(),
	} {
		if err := os.WriteFile(file, []byte(said), 0o600); err != nil {
			t.Fatal(err)
		}
		if got := (&Chosen{File: file}).Get(); got != want {
			t.Errorf("%s\n got %+v\nwant %+v", said, got, want)
		}
	}
}

func TestSettingsAreKeptAndChecked(t *testing.T) {
	file := filepath.Join(t.TempDir(), "x", "settings.json")
	c := &Chosen{File: file}
	if p, err := c.Set([]byte(`{"volume":20,"hourCap":0.5}`)); err != nil || p.Volume != 20 || p.Level != "normal" {
		t.Fatal(p, err)
	}
	for _, bad := range []string{`{"hourCap":0}`, `{"hourCap":1000}`, `{"level":"loud"}`, `{"volume":101}`, `{"talk":"type"}`, `no`} {
		if _, err := c.Set([]byte(bad)); err == nil {
			t.Error("accepted", bad)
		}
	}
	if p := (&Chosen{File: file}).Get(); p.Volume != 20 || p.HourCap != 0.5 {
		t.Error(p)
	}
}
