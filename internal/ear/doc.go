// Package ear turns speech into text on this computer. The recognizer runs
// in a child process that reads sound from its standard input: it opens no
// port, a crash in it cannot take 小可 down, and it ends when 小可 does,
// because its input closes. While nobody speaks it only waits.
//
// It does not fetch the recognizer's files (internal/fetch) and does not
// decide where a sentence ends (internal/talk).
//
// Begin with ear.go.
//
// In the program:
//   - ear.go: sound in, text out
//   - detect.go: is somebody speaking?
//
// In the child:
//   - serve.go, serve_detect.go: what it is asked and what it answers
//   - recognizer.go, words.go: recognizing, and words to expect
//   - detector.go: telling speech from other sound
//   - library.go, config.go: the library sherpa-onnx
//   - other.go: systems without it
package ear
