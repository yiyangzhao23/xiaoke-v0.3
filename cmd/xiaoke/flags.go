package main

import (
	"context"
	"flag"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"xiaoke/internal/desktop"
	"xiaoke/internal/provider"
)

// options are what can be said when starting her. Each is explained in flags.
type options struct {
	port      int
	open      bool
	urlFile   string
	idle      time.Duration
	keyStdin  bool
	noKeyFile bool

	data      string
	models    string
	named     bool // models was given, and is not the file in data
	libraries string
	driver    string
	record    string
	trace     string

	comma  int
	stream bool
	mirror bool

	apiBase   string
	downloads string
	browser   func(ctx context.Context, url string) error
}

// flags reads and checks them, and fills in what was not said.
func flags(fail func(...any)) options {
	var o options
	flag.IntVar(&o.port, "port", 17860, "loopback port; 0 picks a free one")
	flag.BoolVar(&o.open, "open", true, "open the page in the default browser")
	flag.BoolVar(&o.keyStdin, "key-stdin", false, "read the key from standard input for this run only; it is not stored")
	flag.StringVar(&o.record, "record", "", "keep every talk in words in a new folder in this one, readable by this user only; the page says so")
	flag.StringVar(&o.trace, "trace", "", "append one JSON line per turn (stage times and movements, no words) to this file")
	flag.StringVar(&o.libraries, "libraries", besides(), "folder with the recognizer's libraries")
	flag.StringVar(&o.driver, "driver", driverPath(), "the Cua Driver program she uses the mouse with; without it she cannot")
	flag.StringVar(&o.data, "data", "", "folder for downloaded files (default: this user's own)")
	flag.IntVar(&o.comma, "comma", 0, "characters before a comma may end the first clause (default 6)")
	flag.BoolVar(&o.mirror, "mirror", false, "she may look at a picture of herself, and try a movement there first; costs some seconds and the larger model")
	flag.BoolVar(&o.stream, "stream", true, "play a clause from its first synthesized samples")
	flag.DurationVar(&o.idle, "idle", 5*time.Minute, "end this long after her last page was closed; 0 never")
	flag.StringVar(&o.downloads, "download-base", "", "testing only: a loopback http://127.0.0.1 stand-in for the places the large files come from")
	flag.StringVar(&o.urlFile, "url-file", "", "write the launch URL to this 0600 file instead of only printing it")
	flag.StringVar(&o.apiBase, "api-base", "", "testing only: a loopback http://127.0.0.1 stand-in for the model service")
	flag.StringVar(&o.models, "models", "", "a file that says which models she uses, in place of models.json in -data; form: internal/provider/models.json")
	browser := flag.String("browser", "open", "open: open pages in the default browser; log: only print what would open (testing)")
	flag.BoolVar(&o.noKeyFile, "no-key-file", runtime.GOOS == "darwin", "never keep a key in a file: without a keychain it lasts for this run (always so on a Mac)")
	flag.Parse()
	log.SetFlags(0)

	for name, base := range map[string]string{"-api-base": o.apiBase, "-download-base": o.downloads} {
		if base != "" && !strings.HasPrefix(base, "http://127.0.0.1:") {
			log.Fatal(name + " must be http://127.0.0.1:PORT")
		}
	}
	if o.apiBase == "" {
		o.apiBase = provider.OpenRouter
	}
	switch *browser {
	case "open":
		o.browser = desktop.Open
	case "log":
		o.browser = onlyLogged
	default:
		log.Fatal("-browser must be open or log")
	}
	if o.data == "" {
		dir, err := home()
		if err != nil {
			fail(err)
		}
		o.data = filepath.Join(dir, "xiaoke")
	}
	if o.named = o.models != ""; !o.named {
		o.models = filepath.Join(o.data, "models.json")
	}
	return o
}

func onlyLogged(_ context.Context, raw string) error {
	target, err := desktop.Destination(raw)
	if err == nil {
		log.Printf("browser (not opened, -browser log): %s", target)
	}
	return err
}

// home is where her files go. macOS may empty the caches by itself, and what
// the player has chosen must not go with them.
func home() (string, error) {
	if runtime.GOOS == "darwin" {
		return os.UserConfigDir()
	}
	return os.UserCacheDir()
}

// besides is where the recognizer's libraries lie: Contents/Frameworks in
// the Mac app, else a folder next to the program.
func besides() string {
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	if exe, err = filepath.EvalSymlinks(exe); err != nil {
		return ""
	}
	if runtime.GOOS == "darwin" && filepath.Base(filepath.Dir(exe)) == "MacOS" {
		return filepath.Join(filepath.Dir(exe), "..", "Frameworks")
	}
	return filepath.Join(filepath.Dir(exe), "libraries")
}

// driverPath is where the Cua Driver lies. A Mac has it as a whole app: among
// the app's resources, and without the app among the libraries.
func driverPath() string {
	const app = "CuaDriver.app/Contents/MacOS/cua-driver"
	switch {
	case inApp():
		return filepath.Join(besides(), "../Resources", app)
	case runtime.GOOS == "darwin":
		return filepath.Join(besides(), app)
	case runtime.GOOS == "windows":
		return filepath.Join(besides(), "cua-driver.exe")
	}
	return filepath.Join(besides(), "cua-driver")
}
