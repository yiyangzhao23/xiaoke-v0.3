package main

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"

	"github.com/ebitengine/purego"
	"github.com/ebitengine/purego/objc"
)

// 小可.app has no window and no Dock icon of its own: her page is a browser
// window. It is a real Cocoa process all the same, because otherwise a second
// double click ends in a system error instead of bringing her window back.

func init() { runtime.LockOSThread() } // Cocoa wants the first thread

func inApp() bool {
	exe, err := os.Executable()
	return err == nil && strings.HasSuffix(filepath.Dir(exe), ".app/Contents/MacOS")
}

func selector(name string) objc.SEL { return objc.RegisterName(name) }
func class(name string) objc.ID     { return objc.ID(objc.GetClass(name)) }
func text(s string) objc.ID {
	return class("NSString").Send(selector("alloc")).Send(selector("initWithUTF8String:"), s)
}

var alert func(timeout float64, flags uint64, icon, sound, localization, header, message, ok, alternate, other objc.ID, response *uint64) int32

// tell shows a system dialog and says whether its first button was used.
func tell(title, message, ok, cancel string) bool {
	if alert == nil {
		return true
	}
	var other objc.ID
	if cancel != "" {
		other = text(cancel)
	}
	var response uint64
	alert(0, 0, 0, 0, 0, text(title), text(message), text(ok), other, 0, &response)
	return response&3 == 0
}

// runApp keeps the first thread for the system and runs serve beside it.
// again is called when the player double clicks 小可 while she runs.
func runApp(serve func(), again func()) {
	for _, name := range []string{"Cocoa", "CoreFoundation"} {
		lib, err := purego.Dlopen("/System/Library/Frameworks/"+name+".framework/"+name, purego.RTLD_GLOBAL|purego.RTLD_NOW)
		if err != nil {
			serve()
			return
		}
		if name == "CoreFoundation" {
			purego.RegisterLibFunc(&alert, lib, "CFUserNotificationDisplayAlert")
		}
	}
	delegate, err := objc.RegisterClass("XiaokeDelegate", objc.GetClass("NSObject"), nil, nil, []objc.MethodDef{{
		Cmd: selector("applicationShouldHandleReopen:hasVisibleWindows:"),
		Fn: func(self objc.ID, cmd objc.SEL, app objc.ID, visible bool) bool {
			go again()
			return false
		},
	}})
	if err != nil {
		serve()
		return
	}
	// Without this the system slows down a program that has no window: she
	// would notice the player's hand on the mouse too late.
	const awake = 0x00EFFFFF | 0xFF00000000 // user initiated, latency critical; the Mac may still sleep
	class("NSProcessInfo").Send(selector("processInfo")).
		Send(selector("beginActivityWithOptions:reason:"), uint64(awake), text("小可在陪你")).Send(selector("retain"))
	app := class("NSApplication").Send(selector("sharedApplication"))
	app.Send(selector("setActivationPolicy:"), 1) // accessory: no Dock icon
	app.Send(selector("setDelegate:"), objc.ID(delegate).Send(selector("new")))
	go func() {
		serve()
		os.Exit(0)
	}()
	app.Send(selector("run"))
}

// settled asks a player who opened her from the download folder to move her
// first: macOS then runs a passing copy, which forgets every permission.
func settled() bool {
	exe, _ := os.Executable()
	if !strings.Contains(exe, "/AppTranslocation/") {
		return true
	}
	return !tell("先把小可放好", "请把“小可”拖进“应用程序”文件夹，再从那里打开。不然她记不住你允许过的事。", "好，我去拖", "这次先这样用")
}

func hasApp(bundle string) bool {
	return class("NSWorkspace").Send(selector("sharedWorkspace")).
		Send(selector("URLForApplicationWithBundleIdentifier:"), text(bundle)) != 0
}

// openWindow opens her page as a window of its own. It goes through
// /usr/bin/open, so that the browser asks for the microphone in its own name.
func openWindow(link string) error {
	for _, id := range []string{"com.google.Chrome", "com.microsoft.edgemac"} {
		if hasApp(id) {
			return exec.Command("/usr/bin/open", "-n", "-b", id, "--args", "--app="+link, "--window-size=1100,760").Run()
		}
	}
	if tell("小可需要 Chrome", "小可的窗口在 Chrome 或 Edge 里打开。请先装好其中一个，再双击小可。", "去下载 Chrome", "以后再说") {
		_ = exec.Command("/usr/bin/open", "https://www.google.com/chrome/").Run()
	}
	return errNoBrowser
}

var errNoBrowser = errors.New("neither Chrome nor Edge is installed")
