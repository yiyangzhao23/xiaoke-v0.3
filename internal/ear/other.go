//go:build !darwin && !linux

// Systems without the library: nothing is heard here, and the program says so.

package ear

import "errors"

type recognizer struct{}

func open(string, string, string) (*recognizer, error) {
	return nil, errors.New("not available on this system")
}

func (*recognizer) hear(int, []float32, []string) (string, error) { return "", nil }

type detector struct{}

func openDetector(string, string) (*detector, error) {
	return nil, errors.New("not available on this system")
}

func (*detector) speaking([]float32) bool { return false }
