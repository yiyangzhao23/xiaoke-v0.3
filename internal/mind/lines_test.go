package mind

import (
	"encoding/json"
	"slices"
	"strings"
	"testing"
)

// However the stream is cut, nothing meant for her body is read aloud and no
// word is lost.
func TestBodyIsNeverSpoken(t *testing.T) {
	text := "{\"head\":\"nod\"} 好呀\n（微笑）\n```json\n{\"right\":\n{\"at\":\"cheek\"},\n\"face\":\"smile\"}\n```\n你看，{\"do\":\"wave\"}\n拜拜。\n{\"head\":\"ti"
	for cut := range len(text) {
		var said, body string
		r := &reader{out: func(l Line) { said += l.Say; body += l.Body }}
		r.feed(text[:0])
		// Cuts fall between characters, as in the service's JSON.
		for cut > 0 && cut < len(text) && text[cut]&0xC0 == 0x80 {
			cut++
		}
		r.feed(text[:cut])
		r.feed(text[cut:])
		r.close()
		if said != "好呀你看，拜拜。" || !strings.Contains(body, `"cheek"`) || !strings.HasSuffix(body, `{"head":"ti`) {
			t.Fatalf("cut at %d: said %q, body %q", cut, said, body)
		}
	}
}

// A drawing is handed on stroke by stroke, each time as a line that can be read.
func TestADrawingGrows(t *testing.T) {
	whole := `{"head":"down","then":[{"draw":"<svg><g fill='none'><path d='M1 1L2 2'/><text x='5'>好</text></g><circle r=\"3\"/></svg>"}]}`
	var e entry
	var lines []Line
	r := &reader{out: func(l Line) { e.add(l, false); lines = append(lines, l) }}
	for _, c := range "看。\n" + whole + "\n好了。\n" {
		r.feed(string(c))
	}
	r.close()
	var grown []string
	for _, l := range lines {
		if l.More {
			if !json.Valid([]byte(l.Body)) {
				t.Errorf("not whole: %s", l.Body)
			}
			grown = append(grown, l.Body)
		}
	}
	if len(grown) != 3 || !strings.HasSuffix(grown[1], `</text>"}]}`) {
		t.Errorf("grew as %q", grown)
	}
	kept := slices.DeleteFunc(e.lines, func(l Line) bool { return l.Body == "" })
	if len(kept) != 1 || kept[0].Body != whole {
		t.Errorf("she remembers %v", kept)
	}
}
