package journal

import (
	"testing"
)

// The trace says what her body was to do, and nothing that is on her paper.
func TestTheTraceHoldsNoPaper(t *testing.T) {
	for line, want := range map[string]string{
		`{"right":{"fingers":"2","at":"cheek"},"face":"smile"}`: `{"face":"smile","right":{"fingers":"2","at":"cheek"}}`,
		`{"paper":"<text>secret</text>","head":"tilt"}`:         `{"head":"tilt","paper":"…"}`,
		`{"paper":"secret"}`:                      `{"paper":"…"}`,
		`{"draw":"secret"}`:                       `{"draw":"…"}`,
		`{"paper":""}`:                            `{"paper":""}`,
		`{"do":"hold","with":{"paper":"secret"}}`: `{"do":"hold","with":"…"}`,
		`{"head":"tilt","paper":"<text>secret`:    `{"head":"tilt","…`,
		`{"right":{"fingers":"2"`:                 `{"right":{"fingers":"2"`,
	} {
		if got := movement(line); got != want {
			t.Errorf("%s: %s, want %s", line, got, want)
		}
	}
}
