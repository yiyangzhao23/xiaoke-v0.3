package segment

import (
	"strings"
)

// Part is what was heard in one segment.
type Part struct {
	Text   string
	Forced bool // the segment was closed without a pause
}

// Join joins segment transcripts. ASR ends every segment as a
// sentence; a segment cut without a pause loses that full stop, and one
// cut at a pause keeps a comma. The last segment keeps its own ending.
func Join(parts []Part) string {
	var b strings.Builder
	for i, p := range parts {
		text := p.Text
		if i < len(parts)-1 {
			if trimmed, ok := strings.CutSuffix(text, "。"); ok {
				text = trimmed
				if !p.Forced {
					text += "，"
				}
			}
		}
		b.WriteString(text)
	}
	return b.String()
}
