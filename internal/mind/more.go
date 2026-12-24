// The tool "more", by which she reads the details of the others and of her body.

package mind

import (
	"context"
	"encoding/json"
	"slices"
	"strings"

	"xiaoke/internal/tool"
)

const moreName = "more"

// withMore adds the tool by which she reads the details of the others and of
// her body, if there are any.
func withMore(tools []tool.Tool, extra map[string]string) []tool.Tool {
	names, topics := more(tools, extra)
	if names == "" {
		return tools
	}
	return append(slices.Clone(tools), tool.Tool{Name: moreName, About: "查一样工具或身体动作更细的写法。名字你都知道，平常直接写，不用查。", Params: moreArgs(names),
		Run: func(_ context.Context, args json.RawMessage) tool.Result {
			var a struct{ About string }
			_ = json.Unmarshal(args, &a)
			return tool.Result{Text: lookUp(topics, names, a.About)}
		}})
}

// more collects the details by topic.
func more(tools []tool.Tool, extra map[string]string) (string, map[string]string) {
	topics := map[string]string{}
	var names []string
	put := func(m map[string]string) {
		for _, k := range sorted(m) {
			if topics[k] == "" {
				names = append(names, k)
			}
			topics[k] += m[k]
		}
	}
	for _, t := range tools {
		put(t.More)
	}
	put(extra)
	return strings.Join(names, "、"), topics
}

// lookUp finds a topic, or the lines of any topic about a word such as
// "heart". It always says that this is all there is: otherwise a model may
// ask again and again, for the same or for what does not exist.
func lookUp(topics map[string]string, names, about string) string {
	about = strings.TrimSpace(about)
	if s := topics[about]; s != "" {
		return s + "\n（这一项就这些，照着写就行。）"
	}
	var found []string
	for _, k := range sorted(topics) {
		for line := range strings.Lines(topics[k]) {
			if about != "" && strings.Contains(line, about) {
				found = append(found, k+"："+strings.TrimSpace(line))
			}
		}
	}
	if found != nil {
		return strings.Join(found, "\n") + "\n（写到“" + about + "”的就这些，照着写就行。）"
	}
	return "没有这一项，也没有哪一项写到它，不用再查，用你知道的写法拼。有的是：" + names + "。"
}

func moreArgs(names string) json.RawMessage {
	b, _ := json.Marshal(map[string]any{"type": "object", "required": []string{"about"},
		"properties": map[string]any{"about": map[string]string{"type": "string", "description": names}}})
	return b
}

// sorted are the keys of m in order.
func sorted(m map[string]string) []string {
	var keys []string
	for k := range m {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	return keys
}
