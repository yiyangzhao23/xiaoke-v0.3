package body

import (
	"bytes"
	"context"
	"encoding/json"
	"strings"

	"xiaoke/internal/tool"
)

// Reflect gets a picture of her from the page: as she stands now, or, with a
// line, as she would look doing it. The page shows nothing of that. cannot
// says what of the line her body could not do.
type Reflect func(ctx context.Context, line string) (jpeg []byte, cannot []string, err error)

// Mirror is the tool with which she looks at herself, so that she can correct
// a movement before anybody has seen it.
func Mirror(reflect Reflect) tool.Tool {
	return tool.Tool{
		Name: "mirror", Sees: true,
		About:  "照镜子看自己。写上 line，先看这一行动作做出来是什么样，对方看不到；不对就改了再做。不写是看你现在的样子。没把握的动作，或对方说你做得不对时才用。",
		Params: json.RawMessage(`{"type":"object","properties":{"line":{"type":"string","description":"一行身体动作，写法和平时一样"}}}`),
		Run: func(ctx context.Context, args json.RawMessage) tool.Result {
			var a struct{ Line json.RawMessage }
			_ = json.Unmarshal(args, &a)
			// The line may come as text or as the object itself.
			line := ""
			if json.Unmarshal(a.Line, &line) != nil {
				line = string(bytes.TrimSpace(a.Line))
			}
			jpeg, cannot, err := reflect(ctx, line)
			if err != nil {
				return tool.Result{Text: "镜子现在照不了，这是程序的问题。"}
			}
			text := "这是你自己。图左边是你的右手。"
			if line != "" {
				text = "这是你做这一行的样子，还没有做给对方看。从左到右是先后几个瞬间，每个瞬间里图左边是你的右手。"
			}
			if len(cannot) > 0 {
				text += "身体没做到：" + strings.Join(cannot, "；") + "。"
			}
			return tool.Result{Text: text, Pictures: []tool.Picture{{What: "镜子里的你", JPEG: jpeg}}}
		},
	}
}
