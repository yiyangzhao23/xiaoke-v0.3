// Our own events on macOS.

package act

import (
	"errors"
	"time"

	"github.com/ebitengine/purego"
)

// mown asks macOS. That its events are made rightly is tested; that the system
// takes them can only be seen with a person at the Mac.
type mown struct {
	key_  func(source uintptr, code uint16, down bool) uintptr
	mouse func(source uintptr, kind uint32, at cgPoint, button uint32) uintptr
	where func(event uintptr) cgPoint
	blank func(source uintptr) uintptr
	post  func(tap uint32, event uintptr)
	free  func(uintptr)
	since func(state int32, kind uint32) float64
}

type cgPoint struct{ X, Y float64 }

const (
	leftUp    = 2  // kCGEventLeftMouseUp
	moved     = 5  // kCGEventMouseMoved
	hidEvents = 0  // kCGHIDEventTap
	hidState  = 1  // kCGEventSourceStateHIDSystemState
	keyDown   = 10 // kCGEventKeyDown
)

// newOwn is nil if the system's functions are not there.
func newOwn() events {
	const now = purego.RTLD_NOW | purego.RTLD_GLOBAL
	g, e1 := purego.Dlopen("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices", now)
	f, e2 := purego.Dlopen("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation", now)
	if e1 != nil || e2 != nil {
		return nil
	}
	o := &mown{}
	purego.RegisterLibFunc(&o.key_, g, "CGEventCreateKeyboardEvent")
	purego.RegisterLibFunc(&o.mouse, g, "CGEventCreateMouseEvent")
	purego.RegisterLibFunc(&o.where, g, "CGEventGetLocation")
	purego.RegisterLibFunc(&o.blank, g, "CGEventCreate")
	purego.RegisterLibFunc(&o.post, g, "CGEventPost")
	purego.RegisterLibFunc(&o.since, g, "CGEventSourceSecondsSinceLastEventType")
	purego.RegisterLibFunc(&o.free, f, "CFRelease")
	return o
}

// Places of the keys on a US keyboard, which is what the system counts by.
var places = map[string]uint16{"a": 0, "s": 1, "d": 2, "f": 3, "h": 4, "g": 5, "z": 6, "x": 7, "c": 8, "v": 9, "b": 11, "q": 12, "w": 13,
	"e": 14, "r": 15, "y": 16, "t": 17, "1": 18, "2": 19, "3": 20, "4": 21, "6": 22, "5": 23, "=": 24, "9": 25, "7": 26, "-": 27, "8": 28,
	"0": 29, "]": 30, "o": 31, "u": 32, "[": 33, "i": 34, "p": 35, "enter": 36, "l": 37, "j": 38, "'": 39, "k": 40, ";": 41, "\\": 42,
	",": 43, "/": 44, "n": 45, "m": 46, ".": 47, "tab": 48, "space": 49, "`": 50, "backspace": 51, "escape": 53,
	"f5": 96, "f6": 97, "f7": 98, "f3": 99, "f8": 100, "f9": 101, "f11": 103, "f10": 109, "f12": 111, "home": 115, "pageup": 116,
	"delete": 117, "f4": 118, "end": 119, "f2": 120, "pagedown": 121, "f1": 122, "left": 123, "right": 124, "down": 125, "up": 126}

func (o *mown) send(event uintptr) error {
	if event == 0 {
		return errors.New("the system gave no event")
	}
	o.post(hidEvents, event)
	o.free(event)
	return nil
}

func (o *mown) key(name string, down bool) error {
	c, ok := places[name]
	if !ok {
		return errors.New("no such key")
	}
	return o.send(o.key_(0, c, down))
}

func (o *mown) typed() (time.Time, bool) {
	s := o.since(hidState, keyDown)
	if s < 0 || s > 86400 {
		return time.Time{}, true
	}
	return time.Now().Add(-time.Duration(s * float64(time.Second))), true
}

func (o *mown) letGo() error {
	e := o.blank(0)
	if e == 0 {
		return errors.New("the system gave no event")
	}
	at := o.where(e)
	o.free(e)
	return o.send(o.mouse(0, leftUp, at, 0))
}

func (o *mown) pointer(p Point) error { return o.send(o.mouse(0, moved, cgPoint(p), 0)) }
