// Package fetch downloads the large files 小可 needs at first start. A
// download that was cut off goes on where it stopped, and nothing is put in
// place before its hash is right.
//
// It does not choose what is needed and does not show anything:
// internal/server does.
//
// Begin with item.go and set.go.
//   - files.go: the files there are
//   - item.go: one of them, and the kinds of failure
//   - set.go: several as one download
//   - download.go: one file from the net
//   - unpack.go: the wanted files out of an archive
package fetch
