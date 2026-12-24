// Speech into text, by a service or by the recognizer on this computer.

package provider

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"mime/multipart"
)

// maxTranscript is the longest text that is taken for speech, in bytes.
const maxTranscript = 4000

// Transcribe sends one whole utterance.
func (c *Client) Transcribe(ctx context.Context, wav []byte) (string, error) {
	const op = "hear"
	if len(wav) < 44 || string(wav[:4]) != "RIFF" {
		return "", &Error{Op: op, Kind: KindRequest, Err: errors.New("need a WAV")}
	}
	if c.Hear.Service == Here {
		return c.hearHere(ctx, op, wav)
	}
	resp, err := c.sendSound(ctx, op, wav)
	if err != nil {
		return "", err
	}
	defer resp.close()
	var result struct {
		Text  *string `json:"text"`
		Usage *usage  `json:"usage"`
	}
	err = json.NewDecoder(io.LimitReader(resp.Body, 256<<10)).Decode(&result)
	resp.paid(result.Usage)
	if err != nil && ctx.Err() != nil {
		return "", classify(op, ctx, err)
	}
	if err != nil || result.Text == nil || len(*result.Text) > maxTranscript {
		return "", &Error{Op: op, Kind: KindResponse, Err: errors.New("bad transcript")}
	}
	return *result.Text, nil
}

func (c *Client) hearHere(ctx context.Context, op string, wav []byte) (string, error) {
	text, err := c.Ear(ctx, wav)
	var e *Error
	switch {
	case err == nil:
		return text, nil
	case errors.As(err, &e):
		return "", e
	case ctx.Err() != nil:
		return "", classify(op, ctx, err)
	}
	return "", &Error{Op: op, Kind: KindResponse, Err: err}
}

// sendSound sends it as a form or as JSON, whichever the service takes.
func (c *Client) sendSound(ctx context.Context, op string, wav []byte) (*answer, error) {
	const path = "/audio/transcriptions"
	if !c.Hear.Form {
		return c.do(ctx, op, c.Hear, path, map[string]any{
			"input_audio": map[string]string{"data": base64.StdEncoding.EncodeToString(wav), "format": "wav"},
			"language":    "zh",
		})
	}
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	form.WriteField("model", c.Hear.ID)
	form.WriteField("language", "zh")
	file, _ := form.CreateFormFile("file", "speech.wav")
	file.Write(wav)
	form.Close()
	return c.send(ctx, op, c.Hear, path, form.FormDataContentType(), body.Bytes())
}
