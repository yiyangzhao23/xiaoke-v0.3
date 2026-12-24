// The system's leave to use the mouse and to see the screen, on macOS.

package act

import (
	"context"

	"github.com/ebitengine/purego"
	"github.com/ebitengine/purego/objc"
)

// askSystem has macOS ask for both permissions in 小可's own name. The
// driver never asks when it runs inside another program.
func askSystem() {
	const now = purego.RTLD_NOW | purego.RTLD_GLOBAL
	if _, err := purego.Dlopen("/System/Library/Frameworks/Foundation.framework/Foundation", now); err != nil {
		return
	}
	if lib, err := purego.Dlopen("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices", now); err == nil {
		if f, err := purego.Dlsym(lib, "AXIsProcessTrustedWithOptions"); err == nil {
			str := objc.ID(objc.GetClass("NSString"))
			key := str.Send(objc.RegisterName("stringWithUTF8String:"), "AXTrustedCheckOptionPrompt\x00")
			yes := objc.ID(objc.GetClass("NSNumber")).Send(objc.RegisterName("numberWithBool:"), true)
			options := objc.ID(objc.GetClass("NSDictionary")).Send(objc.RegisterName("dictionaryWithObject:forKey:"), yes, key)
			purego.SyscallN(f, uintptr(options))
		}
	}
	if lib, err := purego.Dlopen("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics", now); err == nil {
		if f, err := purego.Dlsym(lib, "CGRequestScreenCaptureAccess"); err == nil {
			purego.SyscallN(f)
		}
	}
}

// Permit says whether macOS allows both, and with ask has it put the question.
// A fresh driver is started for each look, because a running
// program does not notice a new permission.
func (d *Driver) Permit(ask bool) bool {
	if ask {
		askSystem()
	}
	d.Close()
	return d.allowed()
}

// allowed reads the permissions without asking for them.
func (d *Driver) allowed() bool {
	var has struct {
		Mouse  bool `json:"accessibility"`
		Screen bool `json:"screen_recording"`
	}
	ctx, cancel := context.WithTimeout(context.Background(), stuck)
	defer cancel()
	_, err := d.call(ctx, "check_permissions", map[string]any{"prompt": false}, &has)
	return err == nil && has.Mouse && has.Screen
}
