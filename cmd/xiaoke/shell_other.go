//go:build !darwin

package main

import (
	"errors"

	"xiaoke/internal/desktop"
)

// Only the Mac has 小可 as an app; elsewhere she is a plain program.
func inApp() bool                   { return false }
func runApp(serve func(), _ func()) { serve() }
func settled() bool                 { return true }
func tell(_, _, _, _ string) bool   { return true }
func openWindow(link string) error  { return desktop.OpenLocal(link) }

var errNoBrowser = errors.New("neither Chrome nor Edge is installed")
