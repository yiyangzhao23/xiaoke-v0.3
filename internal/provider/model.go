// One model: what its entry in models.json can say, and what is wrong with it.

package provider

import (
	"slices"
	"strings"
	"time"

	"xiaoke/internal/recognizer"
)

const (
	// Account is the service that the player has signed in to. Its key goes
	// to no other address.
	Account = "openrouter"
	// Here is this computer: it needs no service.
	Here = "here"
	// Folder is a folder of answers written by hand, for Compose. The ID is
	// where it is.
	Folder = "folder"
	// OpenRouter is where Account is.
	OpenRouter = "https://openrouter.ai/api/v1"
)

// Model is one line of the configuration.
type Model struct {
	Name    string         `json:"name"`            // what the places call it
	Label   string         `json:"label,omitempty"` // a voice with one is on offer in the settings
	Service string         `json:"service"`         // Account, Here, Folder, or an address up to and including the version
	ID      string         `json:"id,omitempty"`    // what the service calls it
	Can     []string       `json:"can"`
	Options map[string]any `json:"options,omitempty"` // sent with every request
	// Most is the highest cost of one request in dollars, used until the
	// service has said what it really was.
	Most float64 `json:"most,omitempty"`
	// PerCharacter is what a voice costs for each character it is given. A
	// voice answers with sound alone, so its cost is worked out, not told.
	PerCharacter float64 `json:"perCharacter,omitempty"`
	WaitSeconds  float64 `json:"waitSeconds,omitempty"` // for the first byte; 10 without it
	Speaker      string  `json:"speaker,omitempty"`     // a voice's own name
	Form         bool    `json:"form,omitempty"`        // recordings go as a form
	// Detail is how finely it looks at the picture of this moment and at
	// earlier ones, in its service's words.
	Detail struct {
		Fine   string `json:"fine,omitempty"`
		Coarse string `json:"coarse,omitempty"`
	} `json:"detail,omitzero"`
	SmallestPicture int `json:"smallestPicture,omitempty"` // the shortest side it takes, in pixels
	// Limits is how sure it has to be for a yes, for each question.
	Limits map[string]float64 `json:"limits,omitempty"`
	Note   []string           `json:"note,omitempty"` // for a reader
}

// Title is how a model is called in a record.
func (m Model) Title() string {
	if m.ID == "" {
		return m.Name
	}
	return m.ID
}

func (m Model) wait() time.Duration { return time.Duration(m.WaitSeconds * float64(time.Second)) }

func (m Model) wrong() string {
	if m.Service == Here {
		if _, there := recognizer.Named(m.ID); !there || !slices.Equal(m.Can, []string{"hearing"}) {
			return "写了 here：这台电脑上只有识别器，can 写 hearing，id 是这几个里的一个：" + strings.Join(recognizer.Names(), "、")
		}
		return ""
	}
	if m.ID == "" {
		return "没有 id"
	}
	if m.Service == Folder {
		if !slices.Equal(m.Can, []string{"writing"}) {
			return "写了 folder：can 只能写 writing，id 是放答案的文件夹"
		}
		return ""
	}
	if m.Service != Account && CheckAddress(m.Service) != nil {
		return "的 service 不对：要 openrouter、here，或 https:// 开头的地址"
	}
	if m.Most <= 0 {
		return "没有 most（一次请求最多花多少美元）"
	}
	if m.WaitSeconds < 0 || m.PerCharacter < 0 || m.SmallestPicture < 0 {
		return "有一个数是负的"
	}
	if slices.Contains(m.Can, "questions") {
		for _, q := range Asked {
			l, there := m.Limits[q]
			if !there && slices.Contains(guards, q) {
				continue
			}
			if l <= 0 || l > 1 {
				return "的 limits 里缺 " + q + "，或不在 0 到 1 之间"
			}
		}
	}
	return ""
}
