// Everything that the mouse and the keys can do in a window.
// Whatever goes down is let go of, whoever or whatever ends it.

package act

import (
	"context"
	"errors"
	"time"
)

// Lets says whether we can let go ourselves: see Reach.
func (d *Driver) Lets() bool { return d.hand() != nil }

// release lets go of the button after a move that did not end well. Whether
// the driver was ended, hung or died: nothing else would do it.
func (d *Driver) release(err error) error {
	if o := d.hand(); err != nil && o != nil {
		err = errors.Join(err, o.letGo())
		// What an ended driver had already sent may arrive after this.
		time.Sleep(50 * time.Millisecond)
		err = errors.Join(err, o.letGo())
	}
	return err
}

// Tap clicks, with the real mouse and the real focus for a moment: games read
// nothing else.
func (d *Driver) Tap(ctx context.Context, w Window, s Shot, at Point, how Tap) error {
	args := map[string]any{"pid": w.PID, "window_id": w.ID, "capture_id": s.ID,
		"x": at.X * float64(s.W), "y": at.Y * float64(s.H), "delivery_mode": "foreground", "count": max(1, how.Count)}
	if how.Right {
		args["button"] = "right"
	}
	if how.Shift {
		args["modifier"] = []string{"shift"}
	}
	// The button is down for a moment only, so a click does not depend on it.
	if up, err := d.kept(pressed{Button: true}); err == nil {
		defer up()
	}
	_, err := d.call(ctx, "click", args, nil)
	return d.release(err)
}

// Drag holds the button on the way from one point to the other.
func (d *Driver) Drag(ctx context.Context, w Window, s Shot, from, to Point, long time.Duration) error {
	if !d.Lets() {
		return ErrCannot
	}
	pid, err := d.pid()
	if err != nil {
		return err
	}
	up, err := d.kept(pressed{Button: true, Driver: pid})
	if err != nil {
		return err
	}
	defer up()
	// A driver that hangs with the button down is not waited for.
	timed, cancel := context.WithTimeout(ctx, long+2*time.Second)
	defer cancel()
	_, err = d.callNow(timed, "drag", map[string]any{"pid": w.PID, "window_id": w.ID,
		"from_x": from.X * float64(s.W), "from_y": from.Y * float64(s.H), "to_x": to.X * float64(s.W), "to_y": to.Y * float64(s.H),
		"duration_ms": long.Milliseconds(), "steps": min(200, max(20, long.Milliseconds()/20)), "delivery_mode": "foreground"})
	return d.release(err)
}

// Hover puts the pointer there and does nothing else.
func (d *Driver) Hover(ctx context.Context, w Window, at Point) error {
	if !d.Lets() {
		return ErrCannot
	}
	if ctx.Err() != nil {
		return ctx.Err()
	}
	return d.hand().pointer(Point{w.X + at.X*w.W, w.Y + at.Y*w.H})
}

// Scroll turns the wheel over a point.
func (d *Driver) Scroll(ctx context.Context, w Window, s Shot, at Point, way string, times int) error {
	_, err := d.call(ctx, "scroll", map[string]any{"pid": w.PID, "window_id": w.ID, "direction": way, "amount": times,
		"x": at.X * float64(s.W), "y": at.Y * float64(s.H), "delivery_mode": "foreground"}, nil)
	return err
}

// Type writes text into the field that has the keys.
func (d *Driver) Type(ctx context.Context, w Window, text string) error {
	_, err := d.call(ctx, "type_text", map[string]any{"pid": w.PID, "window_id": w.ID, "text": text, "literal": true,
		"delivery_mode": "foreground"}, nil)
	return err
}

// Hold presses keys together and lets go of all of them, whatever happens.
func (d *Driver) Hold(ctx context.Context, w Window, keys []string, long time.Duration) (err error) {
	o := d.hand()
	if o == nil {
		return ErrCannot
	}
	up, err := d.kept(pressed{Keys: keys})
	if err != nil {
		return err
	}
	defer up()
	defer func() {
		for _, k := range keys {
			err = errors.Join(err, o.key(k, false))
		}
	}()
	for _, k := range keys {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err := o.key(k, true); err != nil {
			return err
		}
	}
	return pause(ctx, long)
}
