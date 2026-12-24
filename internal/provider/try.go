// The least request that shows that the model in a place works.

package provider

import (
	"context"
	"errors"
)

// Try asks the model in one place for the least that shows it works.
func (c *Client) Try(ctx context.Context, p Place, picture, wav []byte) error {
	switch p {
	case Talk, Play, See:
		slot := map[Place]Slot{Talk: c.Talk, Play: c.Play, See: c.See}[p]
		r, err := c.Converse(ctx, slot, "", []any{map[string]any{"role": "user", "content": []any{
			Part{JPEG: picture, Detail: slot.Detail.Coarse}.Wire(), Part{Text: "用中文简短回答：这是什么颜色？"}.Wire()}}}, nil, Heard{})
		if err == nil && r.Text == "" {
			err = &Error{Op: "talk", Kind: KindResponse, Err: errors.New("no words came back")}
		}
		return err
	case Hear:
		_, err := c.Transcribe(ctx, wav)
		return err
	case Voice:
		return c.Speak(ctx, "你好。", func([]int16) {})
	}
	d, err := c.Decide(ctx, []Part{{Text: "天是蓝的。"}}, map[string]Question{
		"blue": {Type: "noul", Instructions: "天是蓝的吗？", Limit: "happened"}})
	if err == nil && len(d.Answers) == 0 {
		err = &Error{Op: "judge", Kind: KindResponse, Err: errors.New("no answer came back")}
	}
	return err
}
