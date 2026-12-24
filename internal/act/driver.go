// The driver as a Hands and a Mouse: windows, pictures, one key.
// What else it can do is in moves.go. How it is asked is in child.go.

package act

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"image"
	"image/jpeg"
	_ "image/png" // the driver's pictures
	"sync"
)

const (
	widest  = 1280 // of a picture, in pixels
	quality = 85   // of its JPEG
)

// Driver is one Cua Driver child, started when first used. A second one
// watches the pointer, because a child answers one question at a time.
type Driver struct {
	Path string
	mu   sync.Mutex
	run  *child
	once sync.Once
	own  events

	keepMu sync.Mutex
	keep   *keeper
}

// Where is the pointer now, in screen points.
func (d *Driver) Where(ctx context.Context) (Point, error) {
	var p struct{ X, Y *float64 }
	if _, err := d.call(ctx, "get_cursor_position", map[string]any{}, &p); err != nil {
		return Point{}, err
	}
	if p.X == nil || p.Y == nil {
		return Point{}, errors.New("no pointer")
	}
	return Point{*p.X, *p.Y}, nil
}

// Windows are all that the system knows of.
func (d *Driver) Windows(ctx context.Context) ([]Window, error) {
	var list struct {
		Windows []struct {
			ID     int    `json:"window_id"`
			PID    int    `json:"pid"`
			App    string `json:"app_name"`
			Title  string `json:"title"`
			Seen   *bool  `json:"is_on_screen"`
			Front  *int   `json:"z_index"`
			Bounds struct{ X, Y, Width, Height float64 }
		} `json:"windows"`
	}
	if _, err := d.call(ctx, "list_windows", map[string]any{}, &list); err != nil {
		return nil, err
	}
	var out []Window
	for _, w := range list.Windows {
		o := Window{ID: w.ID, PID: w.PID, App: w.App, Title: w.Title, X: w.Bounds.X, Y: w.Bounds.Y,
			W: w.Bounds.Width, H: w.Bounds.Height, Seen: w.Seen == nil || *w.Seen}
		if w.Front != nil {
			o.Front, o.Ordered = *w.Front, true
		}
		out = append(out, o)
	}
	return out, nil
}

// Front brings a window to the front.
func (d *Driver) Front(ctx context.Context, w Window) error {
	_, err := d.call(ctx, "bring_to_front", map[string]any{"pid": w.PID, "window_id": w.ID}, nil)
	return err
}

// Look takes a picture of a window. ErrBlocked if the system gives none.
func (d *Driver) Look(ctx context.Context, w Window) (Shot, error) {
	var s struct {
		ID    string `json:"capture_id"`
		Valid *bool  `json:"screenshot_frame_valid"`
		W     int    `json:"screenshot_width"`
		H     int    `json:"screenshot_height"`
	}
	r, err := d.call(ctx, "get_window_state", map[string]any{"pid": w.PID, "window_id": w.ID,
		"include_accessibility_tree": false, "max_image_dimension": widest}, &s)
	if err != nil {
		return Shot{}, err
	}
	for _, p := range r.Content.Content {
		if p.Type != "image" {
			continue
		}
		raw, err := base64.StdEncoding.DecodeString(p.Data)
		if err != nil {
			return Shot{}, err
		}
		img, _, err := image.Decode(bytes.NewReader(raw))
		if err != nil {
			return Shot{}, err
		}
		if s.ID == "" || s.Valid != nil && !*s.Valid || img.Bounds().Dx() != s.W || img.Bounds().Dy() != s.H {
			return Shot{}, errors.New("the picture cannot be relied on")
		}
		var b bytes.Buffer
		if err := jpeg.Encode(&b, img, &jpeg.Options{Quality: quality}); err != nil {
			return Shot{}, err
		}
		return Shot{ID: s.ID, W: s.W, H: s.H, JPEG: b.Bytes()}, nil
	}
	return Shot{}, ErrBlocked
}

// Press presses one key. The window has the real focus for a moment: games
// read nothing else.
func (d *Driver) Press(ctx context.Context, w Window, key string) error {
	_, err := d.call(ctx, "press_key", map[string]any{"pid": w.PID, "window_id": w.ID, "key": key, "delivery_mode": "foreground"}, nil)
	return err
}
