package segment

import (
	"encoding/binary"
	"math"
	"os"
	"testing"
)

// tone writes ms of a 200 Hz tone at amplitude a (0 is silence) at 16 kHz.
func tone(pcm []byte, ms int, a float64) []byte {
	n := 16 * ms
	for i := 0; i < n; i++ {
		v := int16(a * 32767 * math.Sin(2*math.Pi*200*float64(i)/16000))
		pcm = binary.LittleEndian.AppendUint16(pcm, uint16(v))
	}
	return pcm
}

// feed hands audio to the segmenter in 40 ms packets, as the page does.
func feed(s *Segmenter, audio []byte) []int {
	var cuts []int
	step := 2 * s.Rate / 25
	for end := step; ; end += step {
		if end > len(audio) {
			end = len(audio)
		}
		for _, c := range s.Scan(audio[:end]) {
			cuts = append(cuts, c.At)
		}
		if end == len(audio) {
			return cuts
		}
	}
}

func TestSegmenterCutsAtPauses(t *testing.T) {
	var a []byte
	a = tone(a, 1500, 0.3)
	a = tone(a, 300, 0) // pause: cut once 250 ms of it have passed
	a = tone(a, 1200, 0.3)
	a = tone(a, 200, 0) // too short to cut
	a = tone(a, 800, 0.3)
	cuts := feed(New(16000), a)
	if len(cuts) != 1 || cuts[0] != 2*16*(1500+260) {
		t.Fatalf("cuts %v", cuts)
	}
}

func TestSegmenterNeedsSpeechBeforeAPause(t *testing.T) {
	var a []byte
	a = tone(a, 600, 0.3)
	a = tone(a, 400, 0)
	a = tone(a, 600, 0.3)
	if cuts := feed(New(16000), a); len(cuts) != 0 {
		t.Fatalf("cut %v after 600 ms of speech", cuts)
	}
}

func TestSegmenterForcesAtTheQuietestFrame(t *testing.T) {
	var a []byte
	a = tone(a, 3400, 0.3)
	a = tone(a, 100, 0.02) // a dip, too short and too loud for a pause
	a = tone(a, 2000, 0.3)
	s := New(16000)
	cuts := feed(s, a)
	// Forced at 4 s, inside the dip.
	if len(cuts) != 1 || cuts[0] <= 2*16*3400 || cuts[0] > 2*16*3500 {
		t.Fatalf("cuts %v", cuts)
	}
	// Frames after the cut count toward the next segment.
	if got := len(s.rms)*20 + cuts[0]/32; got != 5500 {
		t.Fatalf("open segment %d ms", got)
	}
}

func TestSegmenterIgnoresSteadyNoise(t *testing.T) {
	var a []byte
	a = tone(a, 300, 0.004) // room noise sets the floor
	a = tone(a, 1200, 0.3)
	a = tone(a, 300, 0.008) // twice the floor, still quiet
	a = tone(a, 600, 0.3)
	s := New(16000)
	if cuts := feed(s, a); len(cuts) != 1 {
		t.Fatalf("cuts %v", cuts)
	}
	if s.Voiced(tone(nil, 500, 0.008)) || !s.Voiced(tone(nil, 80, 0.3)) {
		t.Fatal("voiced")
	}
}

// The saved Mandarin sample: every segment but the last closes while the
// user is still speaking, and no cut falls on a voiced frame.
func TestSegmenterOnSavedMandarin(t *testing.T) {
	wav, err := os.ReadFile("../../../page/public/assets/mandarin.wav")
	if err != nil {
		t.Skip(err)
	}
	pcm := wav[44:]
	s := New(24000)
	cuts := feed(s, pcm)
	if len(cuts) < 2 {
		t.Fatalf("cuts %v", cuts)
	}
	for _, c := range cuts {
		frame := pcm[c-2*480 : c]
		var sum float64
		for i := 0; i < len(frame); i += 2 {
			v := float64(int16(binary.LittleEndian.Uint16(frame[i:]))) / 32768
			sum += v * v
		}
		if r := math.Sqrt(sum / 480); r >= 0.01 {
			t.Errorf("cut at %d ms ends a voiced frame (rms %.3f)", c/48, r)
		}
	}
	t.Logf("cuts at %v ms, last segment %d ms", func() []int {
		var ms []int
		for _, c := range cuts {
			ms = append(ms, c/48)
		}
		return ms
	}(), (len(pcm)-cuts[len(cuts)-1])/48)
}

// Continuous quiet speech never becomes the noise floor.
func TestSegmenterQuietSpeakerStaysSpeech(t *testing.T) {
	var a []byte
	a = tone(a, 3000, 0.045) // RMS about 0.032
	a = tone(a, 300, 0)
	a = tone(a, 500, 0.045)
	if cuts := feed(New(16000), a); len(cuts) != 1 || cuts[0] != 2*16*3260 {
		t.Fatalf("cuts %v", cuts)
	}
}

// The real segments of the saved sample, as a service returned them.
// Content is unchanged; full stops at cuts become nothing (forced) or a
// comma (pause). Against the whole-utterance transcript that leaves 2
// punctuation edits where plain joining left 3.
func TestJoinParts(t *testing.T) {
	parts := []Part{
		{"你好，我是你的虚拟助手。现在我。", true},
		{"会一边说话。", false},
		{"一边做动作，你也可以随时叫停。", true},
		{"我们来比较三个网页。", false},
		{"看看他们各自有什么功能。", false},
	}
	want := "你好，我是你的虚拟助手。现在我会一边说话，一边做动作，你也可以随时叫停我们来比较三个网页，看看他们各自有什么功能。"
	if got := Join(parts); got != want {
		t.Fatalf("\n got %s\nwant %s", got, want)
	}
	// A question or exclamation at a cut is kept.
	if got := Join([]Part{{"真的吗？", true}, {"好。", false}}); got != "真的吗？好。" {
		t.Fatal(got)
	}
}

func TestSegmenterMarksForcedCuts(t *testing.T) {
	var a []byte
	a = tone(a, 1500, 0.3)
	a = tone(a, 300, 0)
	a = tone(a, 4500, 0.3)
	cuts := New(16000).Scan(a)
	if len(cuts) != 2 || cuts[0].Forced || !cuts[1].Forced {
		t.Fatalf("%+v", cuts)
	}
}
