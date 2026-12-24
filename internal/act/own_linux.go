// Our own events on an X display.

package act

import (
	"errors"
	"os"
	"sync"
	"time"

	"github.com/ebitengine/purego"
)

// xown asks an X display. On Linux this package runs only for tests.
type xown struct {
	mu      sync.Mutex
	display uintptr
	sym     func(string) uint64
	code    func(uintptr, uint64) uint8
	sync    func(uintptr, int32) int32
	press   func(uintptr, uint32, int32, uint64) int32
	button  func(uintptr, uint32, int32, uint64) int32
	move    func(uintptr, int32, int32, int32, uint64) int32
	keys    func(uintptr, *[32]byte) int32
}

// newOwn is nil if the system's functions are not there.
func newOwn() events {
	const now = purego.RTLD_NOW | purego.RTLD_GLOBAL
	x, e1 := purego.Dlopen("libX11.so.6", now)
	t, e2 := purego.Dlopen("libXtst.so.6", now)
	if e1 != nil || e2 != nil || os.Getenv("DISPLAY") == "" {
		return nil
	}
	o := &xown{}
	var open func(string) uintptr
	purego.RegisterLibFunc(&open, x, "XOpenDisplay")
	purego.RegisterLibFunc(&o.sym, x, "XStringToKeysym")
	purego.RegisterLibFunc(&o.code, x, "XKeysymToKeycode")
	purego.RegisterLibFunc(&o.sync, x, "XSync")
	purego.RegisterLibFunc(&o.keys, x, "XQueryKeymap")
	purego.RegisterLibFunc(&o.press, t, "XTestFakeKeyEvent")
	purego.RegisterLibFunc(&o.button, t, "XTestFakeButtonEvent")
	purego.RegisterLibFunc(&o.move, t, "XTestFakeMotionEvent")
	if o.display = open(os.Getenv("DISPLAY")); o.display == 0 {
		return nil
	}
	return o
}

var xnames = map[string]string{"up": "Up", "down": "Down", "left": "Left", "right": "Right", "enter": "Return", "tab": "Tab",
	"escape": "Escape", "backspace": "BackSpace", "delete": "Delete", "pageup": "Prior", "pagedown": "Next", "home": "Home", "end": "End",
	"f1": "F1", "f2": "F2", "f3": "F3", "f4": "F4", "f5": "F5", "f6": "F6", "f7": "F7", "f8": "F8", "f9": "F9", "f10": "F10", "f11": "F11", "f12": "F12"}

func (o *xown) key(name string, down bool) error {
	o.mu.Lock()
	defer o.mu.Unlock()
	if n, ok := xnames[name]; ok {
		name = n
	}
	s := o.sym(name)
	if s == 0 && len(name) == 1 {
		s = uint64(name[0]) // signs have names of their own, but Latin-1 is its own number
	}
	c := o.code(o.display, s)
	if c == 0 {
		return errors.New("no such key")
	}
	o.press(o.display, uint32(c), flag(down), 0)
	o.sync(o.display, 0)
	return nil
}

func (o *xown) letGo() error {
	o.mu.Lock()
	defer o.mu.Unlock()
	o.button(o.display, 1, 0, 0)
	o.sync(o.display, 0)
	return nil
}

func (o *xown) pointer(p Point) error {
	o.mu.Lock()
	defer o.mu.Unlock()
	o.move(o.display, -1, int32(p.X+0.5), int32(p.Y+0.5), 0)
	o.sync(o.display, 0)
	return nil
}

func (o *xown) typed() (time.Time, bool) {
	o.mu.Lock()
	defer o.mu.Unlock()
	var down [32]byte
	if o.keys(o.display, &down); down != [32]byte{} {
		return time.Now(), true
	}
	return time.Time{}, true
}

func flag(b bool) int32 {
	if b {
		return 1
	}
	return 0
}
