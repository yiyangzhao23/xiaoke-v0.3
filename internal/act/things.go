// The system's own list of what is in a window.

package act

import (
	"context"
	"strings"
)

// Things is empty for most games. It is no error when there is nothing.
func (d *Driver) Things(ctx context.Context, w Window) ([]Thing, error) {
	var tree struct {
		Elements []struct {
			Role   string  `json:"role"`
			Label  *string `json:"label"`
			Secret *bool   `json:"is_password"`
			Frame  *struct{ X, Y, W, H float64 }
		} `json:"elements"`
	}
	_, err := d.call(ctx, "get_window_state", map[string]any{"pid": w.PID, "window_id": w.ID,
		"include_screenshot": false, "tree_format": "elements", "timeout_ms": 400}, &tree)
	if err != nil {
		return nil, err
	}
	var out []Thing
	for _, e := range tree.Elements {
		f := e.Frame
		if f == nil || f.W <= 0 || f.H <= 0 || w.W <= 0 || w.H <= 0 {
			continue
		}
		t := Thing{Role: e.Role, X: (f.X - w.X) / w.W, Y: (f.Y - w.Y) / w.H, W: f.W / w.W, H: f.H / w.H, Secret: e.Secret != nil && *e.Secret}
		if e.Label != nil {
			t.Name = strings.Join(strings.Fields(*e.Label), " ")
		}
		if m := t.Middle(); m.X <= 0 || m.X >= 1 || m.Y <= 0 || m.Y >= 1 || t.W > 0.95 && t.H > 0.95 || t.Name == "" && !t.Secret {
			continue
		}
		out = append(out, t)
	}
	return out, nil
}
