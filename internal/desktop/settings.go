// The page of the system's settings for a permission.

package desktop

import (
	"errors"
	"os/exec"
	"runtime"
)

// Settings opens the page of the system's settings where the player allows
// something: "mic", "camera", "screen" or "mouse".
func Settings(name string) error {
	mac := map[string]string{"mic": "Privacy_Microphone", "camera": "Privacy_Camera", "screen": "Privacy_ScreenCapture", "mouse": "Privacy_Accessibility"}
	switch {
	case mac[name] == "":
	case runtime.GOOS == "darwin":
		return exec.Command("/usr/bin/open", "x-apple.systempreferences:com.apple.preference.security?"+mac[name]).Run()
	case runtime.GOOS == "windows" && name == "mic":
		return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", "ms-settings:privacy-microphone").Run()
	case runtime.GOOS == "windows" && name == "camera":
		return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", "ms-settings:privacy-webcam").Run()
	}
	return errors.New("no such page")
}
