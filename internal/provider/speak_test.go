package provider

import (
	"context"
	"encoding/binary"
	"fmt"
	"math"
	"net/http"
	"testing"
)

func TestSpeakKeepsSamplesWholeAcrossOddReads(t *testing.T) {
	want := make([]int16, 3001)
	raw := make([]byte, len(want)*2)
	for i := range want {
		want[i] = int16(i*7 - 9000)
		binary.LittleEndian.PutUint16(raw[2*i:], uint16(want[i]))
	}
	c, m := serve(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "audio/pcm;rate=24000;channels=1")
		for i, n := 0, 1; i < len(raw); n = n*3%97 + 1 {
			end := min(i+n, len(raw))
			w.Write(raw[i:end])
			w.(http.Flusher).Flush()
			i = end
		}
	})
	c.Voice.PerCharacter = 0.5
	var got []int16
	err := c.Speak(context.Background(), "你好", func(s []int16) { got = append(got, s...) })
	if err != nil || len(got) != len(want) {
		t.Fatal(err, len(got))
	}
	if m.cost != 1 || !m.known {
		t.Fatal("two characters at 0.5: ", m)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("sample %d is %d, want %d", i, got[i], want[i])
		}
	}
}

// A second of the same tone stays a second and keeps its height, whatever
// rate a service sends.
func TestAVoiceOfAnotherRateIsNotFasterOrHigher(t *testing.T) {
	for _, rate := range []int{8000, 16000, 22050, 24000, 48000} {
		c, _ := serve(t, func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", fmt.Sprintf("audio/pcm;rate=%d", rate))
			var b []byte
			for i := range rate {
				b = binary.LittleEndian.AppendUint16(b, uint16(int16(9000*math.Sin(2*math.Pi*440*float64(i)/float64(rate)))))
			}
			w.Write(b)
		})
		n, ups, last := 0, 0, int16(0)
		if err := c.Speak(context.Background(), "啊", func(s []int16) {
			for _, v := range s {
				if last < 0 && v >= 0 {
					ups++
				}
				last = v
			}
			n += len(s)
		}); err != nil {
			t.Fatal(err)
		}
		if n < Rate-5 || n > Rate || ups < 438 || ups > 440 {
			t.Errorf("%d: %d samples, %d waves", rate, n, ups)
		}
	}
}

func TestSpeakRefusesWhatIsNotPlainSound(t *testing.T) {
	for _, kind := range []string{"application/json", "audio/mpeg", "audio/pcm;channels=2"} {
		c, _ := serve(t, func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", kind)
			w.Write([]byte{1, 2, 3, 4})
		})
		if err := c.Speak(context.Background(), "你", func([]int16) { t.Error("played it") }); kindOf(err) != KindResponse {
			t.Errorf("%s: %v", kind, err)
		}
	}
}
