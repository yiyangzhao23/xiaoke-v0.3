// Package page is the page that the player sees, as npm run build leaves it.
package page

import (
	"embed"
	"io/fs"
)

//go:embed all:dist
var built embed.FS

// Files are those of the page. Without a build there is no index.html.
func Files() fs.FS {
	files, err := fs.Sub(built, "dist")
	if err != nil {
		panic(err) // the name is a constant
	}
	return files
}
