// What a model is given: a text, a sound or a picture, in the service's form.

package provider

import (
	"encoding/base64"
)

// Part is one piece of what the user gave: exactly one field is set.
type Part struct {
	Text string
	WAV  []byte
	JPEG []byte
	// Detail is how finely the service looks at the picture, as it names it;
	// "" leaves that to the service.
	Detail string
}

// Wire is the part in the service's form.
func (p Part) Wire() map[string]any {
	switch {
	case p.WAV != nil:
		return map[string]any{"type": "input_audio", "input_audio": map[string]string{
			"data": base64.StdEncoding.EncodeToString(p.WAV), "format": "wav"}}
	case p.JPEG != nil:
		image := map[string]string{"url": "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(p.JPEG)}
		if p.Detail != "" {
			image["detail"] = p.Detail
		}
		return map[string]any{"type": "image_url", "image_url": image}
	}
	return map[string]any{"type": "text", "text": p.Text}
}
