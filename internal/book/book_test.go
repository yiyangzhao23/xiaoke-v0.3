package book

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const given = `{"moves":{"wave":{"zh":"挥手","also":["hello"],"rare":true,"right":{"move":"wave"}}}}`

func TestLearnsKeepsAndFinds(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "book")
	b, err := Open(dir, []byte(given))
	if err != nil {
		t.Fatal(err)
	}
	if p, ok := b.Find("挥手"); !ok || string(p.Line) != `{"right":{"move":"wave"}}` || b.List() != "" {
		t.Fatal(p, ok, b.List())
	}
	one := Page{Name: "圆圈舞", Also: []string{"华尔兹style"}, About: "双手拉开\n绕着圈跳", Version: Version{Line: json.RawMessage(`{"bpm":132}`), By: "a"}}
	if _, err := b.Write(one); err != nil {
		t.Fatal(err)
	}
	one.Also, one.About, one.Line, one.By = nil, "", json.RawMessage(`{"bpm":120}`), "b"
	if _, err := b.Write(one); err != nil {
		t.Fatal(err)
	}
	// One she had from the beginning is changed under its own name.
	if p, err := b.Write(Page{Name: "hello", Version: Version{Line: json.RawMessage(`{"right":"up"}`)}}); err != nil || p.Name != "wave" {
		t.Fatal(p, err)
	}
	if err := errors.Join(b.Heard("华尔兹 Style", "手再高一点")); err != nil {
		t.Fatal(err)
	}
	_ = os.WriteFile(filepath.Join(dir, "broken.json"), []byte("{"), 0o600)

	b, err = Open(dir, []byte(given))
	if err != nil {
		t.Fatal(err)
	}
	p, ok := b.Find("华尔兹style")
	if !ok || string(p.Line) == "" || p.By != "b" || len(p.Before) != 1 || p.Before[0].By != "a" || p.Said[0].Text != "手再高一点" || p.About != "双手拉开 绕着圈跳" {
		t.Fatalf("%+v", p)
	}
	if l := b.List(); !strings.Contains(l, "圆圈舞（双手拉开 绕着圈跳）") || b.Moves()["wave"]["right"] != "up" {
		t.Fatal(l, b.Moves())
	}
}

func TestRefusesWhatIsNoMovement(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "book")
	b, _ := Open(dir, []byte(given))
	good := Version{Line: json.RawMessage(`{"right":"up"}`)}
	for _, p := range []Page{{Name: "../..", Version: good}, {Name: strings.Repeat("长", 21), Version: good},
		{Name: "跳", Version: Version{Line: json.RawMessage(`[1]`)}}, {Name: "跳"}} {
		if _, err := b.Write(p); err == nil {
			t.Errorf("%+v was taken", p)
		}
	}
	if err := b.Heard("wave", "好"); err != ErrNone {
		t.Error(err)
	}
	if _, err := b.Write(Page{Name: "../跳", Version: good}); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(dir, "跳.json")); err != nil {
		t.Error(err)
	}
}

// What somebody asks for by name is looked up, among all the names she has.
func TestANameInSomebodysWords(t *testing.T) {
	b, err := Open(t.TempDir(), []byte(`{"moves":{"paw":{"zh":"招财猫","right":{"at":"ear"}},"no":{"also":["摆"],"head":"shake"}}}`))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := b.Write(Page{Name: "圆圈舞", Also: []string{"华尔兹"}, About: "跳起来", Version: Version{Line: []byte(`{"head":"nod"}`)}}); err != nil {
		t.Fatal(err)
	}
	for words, known := range map[string]bool{"跳个圆圈舞吧": true, "来个招财猫": true, "华尔兹，会吗": true,
		"跳起来": false, "摆一摆": false, "太空步会不会": false} {
		if Named(words, b.Names()) != known {
			t.Errorf("%s: %v expected", words, known)
		}
	}
}

// What comes with the program is there once: the player may have her forget it.
func TestWhatComesWithTheProgramCanBeForgotten(t *testing.T) {
	dir := t.TempDir()
	piece := [][]byte{[]byte(`{"name":"圆圈舞","also":["华尔兹"],"line":{"bpm":132}}`)}
	for i := range 2 {
		b, err := Open(dir, []byte(`{}`))
		if err != nil {
			t.Fatal(err)
		}
		if err := b.Bring(piece); err != nil {
			t.Fatal(err)
		}
		if _, ok := b.Find("华尔兹"); ok != (i == 0) {
			t.Fatal("start ", i, ": ", ok)
		}
		if i == 0 {
			if _, err := b.Forget("圆圈舞"); err != nil {
				t.Fatal(err)
			}
		}
	}
}
