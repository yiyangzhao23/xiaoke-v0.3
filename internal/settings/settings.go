// Package settings keeps what the player has chosen, on this computer. Begin
// with Chosen in prefs.go for a simple choice, and with Models in models.go for
// the models that she uses.
//
//	prefs.go   the simple choices: how much she says, the limit, the place, …
//	models.go  which models she uses: ours, with the lines of the player's file
//	roles.go   the services that the player can fill in in one go, and their lines
//	offer.go   what the settings page shows of the models, and voice and learning
//	take.go    services of the player's own: tried first, then taken
//
// The requests of the page come in internal/server/choices.go.
package settings

import (
	"os"
	"path/filepath"
)

// keep writes a file of the player's whole or not at all, for their eyes only.
func keep(file string, b []byte) error {
	if err := os.MkdirAll(filepath.Dir(file), 0o700); err != nil {
		return err
	}
	if err := os.WriteFile(file+".part", b, 0o600); err != nil {
		return err
	}
	return os.Rename(file+".part", file)
}
