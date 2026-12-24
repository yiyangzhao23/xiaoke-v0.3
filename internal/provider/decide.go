// Yes-or-no questions to the judging model.
// How sure it has to be is in the model's entry: see limits.go.

package provider

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"image/jpeg"
	"io"
)

// Question is one yes-or-no question about what a model is shown.
type Question struct {
	Type         string            `json:"type"`
	Instructions string            `json:"instructions"`
	Criteria     map[string]string `json:"criteria,omitempty"`
	// Limit names the one in the model's entry that makes a yes; without it,
	// the question's own name does.
	Limit string `json:"-"`
}

// Answer is how likely a statement is to be true, from 0 to 1, and whether
// that is enough for a yes.
type Answer struct {
	P   float64 `json:"p"`
	Yes bool    `json:"yes"`
}

// Decision is what the judging model made of some questions. One that it did
// not answer is missing: that is neither yes nor no.
type Decision struct {
	Answers map[string]Answer
	Cost    float64 // 0 if the service did not say
	Model   string  // the one that answered
}

// Decide asks the judging model.
func (c *Client) Decide(ctx context.Context, state []Part, ask map[string]Question) (Decision, error) {
	const op = "judge"
	d := Decision{Model: c.Attention.ID}
	limits := map[string]float64{}
	for k, q := range ask {
		name := q.Limit
		if name == "" {
			name = k
		}
		limit, ok := c.Attention.Limits[name]
		if !ok {
			return d, &Error{Op: op, Kind: KindRequest, Err: fmt.Errorf("no limit for %q", name)}
		}
		limits[k] = limit
	}
	parts := make([]any, len(state))
	for i, p := range state {
		if p.JPEG != nil {
			parts[i] = Part{JPEG: atLeast(p.JPEG, c.Attention.SmallestPicture)}.Wire()
		} else {
			parts[i] = p.Text
		}
	}
	resp, err := c.do(ctx, op, c.Attention, "/decisions", map[string]any{"state": parts, "questions": ask})
	if err != nil {
		return d, err
	}
	defer resp.close()
	var out struct {
		Model   string `json:"model"`
		Usage   *usage `json:"usage"`
		Answers map[string]struct {
			Type string   `json:"type"`
			Noul *float64 `json:"noul"`
		} `json:"answers"`
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return d, classify(op, ctx, err)
	}
	if json.Unmarshal(raw, &out) != nil {
		return d, &Error{Op: op, Kind: KindResponse, Err: errors.New("bad answer")}
	}
	resp.paid(out.Usage)
	if out.Usage != nil && out.Usage.Cost != nil {
		d.Cost = *out.Usage.Cost
	}
	if out.Model != "" {
		d.Model = out.Model
	}
	d.Answers = map[string]Answer{}
	for k, a := range out.Answers {
		if _, asked := limits[k]; asked && a.Type == "noul" && a.Noul != nil && *a.Noul >= 0 && *a.Noul <= 1 {
			d.Answers[k] = Answer{*a.Noul, *a.Noul >= limits[k]}
		}
	}
	return d, nil
}

// atLeast puts a picture that is too small for the model on a grey sheet.
func atLeast(pic []byte, side int) []byte {
	size, err := jpeg.DecodeConfig(bytes.NewReader(pic))
	if err != nil || size.Width >= side && size.Height >= side {
		return pic
	}
	m, err := jpeg.Decode(bytes.NewReader(pic))
	if err != nil {
		return pic
	}
	out := image.NewRGBA(image.Rect(0, 0, max(side, size.Width), max(side, size.Height)))
	draw.Draw(out, out.Bounds(), image.NewUniform(color.Gray{128}), image.Point{}, draw.Src)
	draw.Draw(out, image.Rect(0, 0, size.Width, size.Height), m, m.Bounds().Min, draw.Src)
	var b bytes.Buffer
	if jpeg.Encode(&b, out, &jpeg.Options{Quality: 90}) != nil {
		return pic
	}
	return b.Bytes()
}
