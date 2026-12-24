package provider

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/draw"
	"image/jpeg"
	"io"
	"net/http"
	"strings"
	"testing"
)

// With a model that nobody has measured, a click cannot be checked, and that
// is an error: she does not click. A small picture is made large enough
// without moving what is in it.
func TestDecide(t *testing.T) {
	var got image.Config
	c, m := serve(t, func(w http.ResponseWriter, r *http.Request) {
		var in struct{ State []json.RawMessage }
		json.NewDecoder(r.Body).Decode(&in)
		var p struct {
			Image struct{ URL string } `json:"image_url"`
		}
		json.Unmarshal(in.State[0], &p)
		_, data, _ := strings.Cut(p.Image.URL, ",")
		b, _ := base64.StdEncoding.DecodeString(data)
		pic, err := jpeg.Decode(bytes.NewReader(b))
		if err != nil {
			t.Error(err)
			return
		}
		got = image.Config{Width: pic.Bounds().Dx(), Height: pic.Bounds().Dy()}
		if r, _, _, _ := pic.At(100, 40).RGBA(); r < 0xf000 {
			t.Error("what was in the picture has moved")
		}
		io.WriteString(w, `{"model":"some/model-2","answers":{"harm":{"type":"noul","noul":0.31}}}`)
	})
	small := image.NewGray(image.Rect(0, 0, 400, 80))
	draw.Draw(small, image.Rect(90, 30, 110, 50), image.White, image.Point{}, draw.Src)
	var b bytes.Buffer
	jpeg.Encode(&b, small, nil)
	ask := map[string]Question{"harm": {Type: "noul"}}
	c.Attention.SmallestPicture = 300
	d, err := c.Decide(context.Background(), []Part{{JPEG: b.Bytes()}}, ask)
	if err != nil || !d.Answers["harm"].Yes || d.Model != "some/model-2" || got.Width != 400 || got.Height != 300 {
		t.Error(d, err, got)
	}
	c.Attention.Model = c.Attention.Unmeasured()
	if _, err := c.Decide(context.Background(), []Part{{JPEG: b.Bytes()}}, ask); err == nil || m.asked != 1 {
		t.Error("a model without limits answered whether it is harmful")
	}
}
