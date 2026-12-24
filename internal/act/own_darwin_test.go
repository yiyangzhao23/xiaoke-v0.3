package act

import (
	"testing"

	"github.com/ebitengine/purego"
)

// What lets go of the mouse button is made and read back, and not sent: that
// needs no permission, asks nothing and moves nothing, so it runs over ssh.
// Whether the system takes it can only be seen with a person at the Mac.
func TestOwnEvents(t *testing.T) {
	o, ok := newOwn().(*mown)
	if !ok {
		t.Fatal("the system's functions are not there")
	}
	lib, err := purego.Dlopen("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices", purego.RTLD_NOW|purego.RTLD_GLOBAL)
	if err != nil {
		t.Fatal(err)
	}
	var kind func(event uintptr) uint32
	var number func(event uintptr, field uint32) int64
	purego.RegisterLibFunc(&kind, lib, "CGEventGetType")
	purego.RegisterLibFunc(&number, lib, "CGEventGetIntegerValueField")

	at := cgPoint{312.5, 204.25}
	for _, k := range []uint32{leftUp, moved} {
		e := o.mouse(0, k, at, 0)
		if e == 0 {
			t.Fatal("no event of kind ", k)
		}
		if got := o.where(e); got != at || kind(e) != k {
			t.Errorf("kind %d at %v came back as %d at %v", k, at, kind(e), got)
		}
		o.free(e)
	}
	for _, name := range []string{"a", "right"} {
		for _, down := range []bool{true, false} {
			e := o.key_(0, places[name], down)
			if e == 0 {
				t.Fatal("no event for key ", name)
			}
			const code, pressed, released = 9, 10, 11
			want := uint32(released)
			if down {
				want = pressed
			}
			if number(e, code) != int64(places[name]) || kind(e) != want {
				t.Errorf("key %s, down %v, came back as code %d, kind %d", name, down, number(e, code), kind(e))
			}
			o.free(e)
		}
	}
	e := o.blank(0)
	if e == 0 {
		t.Fatal("no blank event: letting go would not know where the pointer is")
	}
	t.Logf("the pointer is at %v", o.where(e))
	o.free(e)
}
