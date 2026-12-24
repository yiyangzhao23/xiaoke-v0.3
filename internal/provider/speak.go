// Text into speech. Sound of another rate is changed in sound.go.

package provider

import (
	"context"
	"encoding/binary"
	"errors"
	"io"
	"mime"
	"strconv"
	"strings"
	"unicode/utf8"
)

// Speak synthesizes one clause and hands on mono PCM16 at our Rate as it
// arrives.
func (c *Client) Speak(ctx context.Context, text string, pcm func([]int16)) error {
	const op = "voice"
	fields := map[string]any{"input": text, "response_format": "pcm"}
	if c.Voice.Speaker != "" {
		fields["voice"] = c.Voice.Speaker
	}
	resp, err := c.do(ctx, op, c.Voice, "/audio/speech", fields)
	if err != nil {
		return err
	}
	defer resp.close()
	if c.Voice.PerCharacter > 0 {
		resp.bill.counted()
		resp.costs(float64(utf8.RuneCountInString(text)) * c.Voice.PerCharacter)
	}
	rate, err := rateOf(resp.Header.Get("Content-Type"))
	if err != nil {
		return &Error{Op: op, Kind: KindResponse, Err: err}
	}
	begun, err := play(io.LimitReader(resp.Body, 32<<20), rate, pcm)
	if err != nil {
		return classify(op, ctx, err)
	}
	if !begun {
		return &Error{Op: op, Kind: KindResponse, Err: errors.New("no sound came back")}
	}
	return nil
}

// rateOf is the sample rate that an answer names, ours if it names none. It is
// an error if the answer is not plain mono sound.
func rateOf(contentType string) (int, error) {
	kind, params, _ := mime.ParseMediaType(contentType)
	if strings.Contains(kind, "json") || strings.HasPrefix(kind, "text/") || kind == "audio/mpeg" {
		return 0, errors.New("not plain sound")
	}
	if ch := params["channels"]; ch != "" && ch != "1" {
		return 0, errors.New("not mono")
	}
	rate, _ := strconv.Atoi(params["rate"])
	if rate == 0 {
		rate = Rate
	}
	if rate < 8000 || rate > 96000 {
		return 0, errors.New("odd sample rate")
	}
	return rate, nil
}

// play hands on sound as it arrives, at our Rate and in whole samples. begun:
// there was some.
func play(r io.Reader, rate int, pcm func([]int16)) (begun bool, err error) {
	buf := make([]byte, 4800)
	held := 0
	ours := resampler{step: float64(rate) / Rate}
	for {
		n, err := r.Read(buf[held:])
		n += held
		if whole := n &^ 1; whole > 0 {
			samples := make([]int16, whole/2)
			for i := range samples {
				samples[i] = int16(binary.LittleEndian.Uint16(buf[2*i:]))
			}
			if samples = ours.feed(samples); len(samples) > 0 {
				begun = true
				pcm(samples)
			}
			if held = n - whole; held == 1 {
				buf[0] = buf[whole]
			}
		} else {
			held = n
		}
		if err == io.EOF {
			return begun, nil
		}
		if err != nil {
			return begun, err
		}
	}
}
