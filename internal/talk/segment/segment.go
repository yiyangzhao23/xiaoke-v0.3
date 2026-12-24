// Package segment hears where the player pauses. What is said before a pause is
// written down while the player still speaks, so that the answer comes sooner.
//
//	segment.go  cuts the sound at the pauses: begin with Scan
//	join.go     puts what was heard in the pieces together again
package segment

import (
	"math"

	"xiaoke/internal/sound"
)

// Segmenter cuts a growing PCM16 capture into utterance segments while the
// user is still speaking, so that each finished segment can go to ASR at
// once. It judges 20 ms frames by RMS against max(0.01, 4 × a noise
// floor). The floor drops to any quieter frame at once and rises by at most
// a doubling every 2 s, up to 0.005, so steady room noise raises the bar
// to at most 0.02 and quiet speech (RMS 0.03) still counts as speech. A segment closes after at least MinSpeechMs of speech
// once PauseMs of quiet follows it, and is forced at the quietest frame of
// its last second when it reaches ForceMs.
type Segmenter struct {
	Rate                          int
	PauseMs, MinSpeechMs, ForceMs int

	scanned int       // bytes judged so far
	cut     int       // byte offset where the open segment starts
	rms     []float64 // per frame of the open segment
	speech  int       // speech frames in the open segment
	quiet   int       // trailing quiet frames
	floor   float64   // 0 until the first frame
}

// New returns the product defaults: 250 ms pause, 1 s of speech
// before a pause may cut, a forced cut at 4 s.
func New(rate int) *Segmenter {
	return &Segmenter{Rate: rate, PauseMs: 250, MinSpeechMs: 1000, ForceMs: 4000}
}

const maxFloor = 0.005

func (s *Segmenter) frameBytes() int { return 2 * s.Rate / 50 }

func (s *Segmenter) threshold() float64 {
	return math.Max(0.01, 4*s.floor)
}

// Cut closes a segment at byte offset At. Forced is a cut without a
// pause, at the quietest frame of the segment's last second.
type Cut struct {
	At     int
	Forced bool
}

// Scan judges every complete new frame of audio and returns the segments
// that closed, in order.
func (s *Segmenter) Scan(audio []byte) []Cut {
	var cuts []Cut
	fb := s.frameBytes()
	for s.scanned+fb <= len(audio) {
		frame := audio[s.scanned : s.scanned+fb]
		s.scanned += fb
		r := sound.Loudness(frame)
		if r < s.floor || s.floor == 0 {
			s.floor = math.Min(math.Max(r, 1e-4), maxFloor)
		} else {
			s.floor = math.Min(s.floor*1.0035, math.Min(r, maxFloor))
		}
		s.rms = append(s.rms, r)
		if r >= s.threshold() {
			s.speech++
			s.quiet = 0
		} else {
			s.quiet++
		}
		switch {
		case s.speech*20 >= s.MinSpeechMs && s.quiet*20 >= s.PauseMs:
			cuts = append(cuts, Cut{At: s.close(s.scanned)})
		case len(s.rms)*20 >= s.ForceMs:
			// No pause: cut at the quietest frame of the last second, so a
			// word is split as rarely as possible.
			from := len(s.rms) - 1000/20
			best := from
			for i := from; i < len(s.rms); i++ {
				if s.rms[i] < s.rms[best] {
					best = i
				}
			}
			at := s.cut + (best+1)*fb
			rest := s.rms[best+1:]
			cuts = append(cuts, Cut{At: s.close(at), Forced: true})
			// The frames after the cut belong to the next segment.
			for _, r := range rest {
				s.rms = append(s.rms, r)
				if r >= s.threshold() {
					s.speech++
					s.quiet = 0
				} else {
					s.quiet++
				}
			}
		}
	}
	return cuts
}

func (s *Segmenter) close(at int) int {
	s.cut = at
	s.rms = s.rms[:0:0]
	s.speech, s.quiet = 0, 0
	return at
}

// Voiced reports whether pcm holds at least 60 ms of frames at or above
// the current speech threshold.
func (s *Segmenter) Voiced(pcm []byte) bool {
	fb, n := s.frameBytes(), 0
	for i := 0; i+fb <= len(pcm); i += fb {
		if sound.Loudness(pcm[i:i+fb]) >= s.threshold() {
			if n++; n >= 3 {
				return true
			}
		}
	}
	return false
}
