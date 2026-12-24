// What the writing model is told, and how its answer is read.
// The first message is writes.txt, with all that a line can say after it.

package compose

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	"xiaoke/internal/book"
)

//go:embed writes.txt
var writes string

// answer is what the model writes: a movement, or that the last one is good, or
// that she does not do this.
type answer struct {
	OK bool `json:"ok"`
	No bool `json:"no"`
	book.Page
}

func say(role, text string) any { return map[string]any{"role": role, "content": text} }

// read finds the JSON in an answer, or says what is wrong with it. To be
// content there has to be a version already.
func read(text string, some bool) (a answer, bad string) {
	from, to := strings.Index(text, "{"), strings.LastIndex(text, "}")
	if from < 0 || to < from || json.Unmarshal([]byte(text[from:to+1]), &a) != nil {
		return a, "这不是一个完整的 JSON。只写一个 JSON，重新写一份完整的。"
	}
	if a.OK = a.OK && some; !a.OK && !a.No && a.Line == nil && a.Program == "" {
		return a, "里面没有 line。重新写一份完整的。"
	}
	return a, ""
}

// answerTo is what the model hears of a version that was practised.
func answerTo(t Tried) string {
	if t.Failed != "" {
		return "没练成：" + t.Failed + "。改好，重新写一份完整的。"
	}
	return "她练了一遍，身体做出来是这样：\n" + t.Text + "\n对照你想要的样子看：哪里没做到、哪里太平、哪里不像。要改，就写一份完整的新的；已经好了，就回答 {\"ok\":true}。"
}

// task is what the player wants, with what the book has of it.
func task(d book.Draft, has *book.Page) string {
	var b strings.Builder
	if d.Talk != "" {
		fmt.Fprintf(&b, "他们刚才在聊：\n%s\n\n", d.Talk)
	}
	if has != nil {
		now, _ := json.Marshal(map[string]any{"name": has.Name, "about": has.About, "line": has.Line})
		if has.Program != "" {
			now, _ = json.Marshal(map[string]any{"name": has.Name, "about": has.About, "program": has.Program})
		}
		fmt.Fprintf(&b, "她本子里现在是这样写的：\n%s\n", now)
		for _, s := range slices.Backward(has.Said) {
			fmt.Fprintf(&b, "对方以前说过：%s\n", s.Text)
		}
		b.WriteString("\n")
	}
	fmt.Fprintf(&b, "对方说：%s\n\n", strings.Join(d.Words, "\n对方又说："))
	if has != nil {
		b.WriteString("如果对方只是要改一处，就只改那一处，别的照旧；如果说不像，就重新想它凭什么像，从头编。")
	} else {
		b.WriteString("把对方要的这个动作编出来。")
	}
	return b.String()
}
