// Package keystore keeps the user's OpenRouter key in Go only: in the OS
// keychain where one is available, otherwise in a 0600 file under the user
// config directory. On a Mac there is no file: a key the keychain does not
// take lasts for this run. Nothing here returns the key to a caller outside
// Go's provider adapters, and nothing logs it. The keys of other services lie
// beside it, by role.
//
// Begin with keystore.go.
//   - keystore.go: the stores, and reading the key
//   - set.go, clear.go: keeping and removing it
//   - status.go: is there one, and where
//   - unavailable.go: is there a keychain at all
//   - unfile.go: keys that must not stay in files
package keystore
