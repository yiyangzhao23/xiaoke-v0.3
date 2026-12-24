package talk

import (
	"maps"
	"math"
	"strings"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/sound"
)

// written is what the player's own record has of a turn that has ended.
func (t *turn) written(cut bool, why string) map[string]any {
	x := map[string]any{"turn": t.n, "began": t.start.Format(time.RFC3339Nano), "input": t.input, "said": t.said,
		"heard": t.voice.heard, "clauses": t.voice.clauses, "cut": cut, "reason": why, "ms": maps.Clone(t.ms)}
	if t.input == "audio" {
		x["loud"] = loudness(t.hearing.audio, t.hearing.rate)
	}
	if t.fixed != "" {
		x["fixed"] = t.fixed // one of her set lines, not written by a model
	}
	if t.unasked != "" {
		x["unasked"] = t.unasked
	}
	if t.wrong.kind != "" {
		x["error"] = strings.TrimSpace(t.wrong.op + " " + string(t.wrong.kind))
	}
	return x
}

// traced is what the trace has of it: no words. written is the line above.
func (t *turn) traced(cut bool, why string, written map[string]any) map[string]any {
	h, v := &t.hearing, &t.voice
	return map[string]any{
		"turn": t.n, "input": t.input, "ms": maps.Clone(t.ms), "cut": cut, "reason": why,
		"clauses": len(v.clauses), "ttsRequests": v.started, "ttsWasted": max(0, v.started-v.presented),
		"asrRequests": h.requests, "asrTailMs": h.tailMs, "asrBusyAtEndpoint": h.busyAtEnd,
		"tts":        v.times,
		"heardChars": len([]rune(v.heard)), "transcriptChars": len([]rune(t.said)),
		"error": t.wrong.kind, "errorOp": t.wrong.op, "errorStatus": t.wrong.status, "clauseChars": clauseChars(v.clauses),
		"unasked": t.unasked, "pictured": t.asked, "loud": written["loud"], "hear": written["hear"], "voice": written["voice"],
	}
}

func clauseChars(clauses []string) []int {
	n := make([]int, len(clauses))
	for i, c := range clauses {
		n[i] = len([]rune(c))
	}
	return n
}

// loudness says how much sound a turn had: its length, and the loudness of the
// whole and of its loudest 20 ms, both from 0 to 1.
func loudness(pcm []byte, rate int) map[string]any {
	most, frame := 0.0, 2*max(1, rate/50)
	for i := 0; i+frame <= len(pcm); i += frame {
		most = max(most, sound.Loudness(pcm[i:i+frame]))
	}
	round := func(v float64) float64 { return math.Round(v*1e5) / 1e5 }
	return map[string]any{"ms": len(pcm) / 2 * 1000 / max(1, rate), "whole": round(sound.Loudness(pcm)), "loudest": round(most)}
}

// speechModels are the ones that hear and speak now.
func (c *Conversation) speechModels() (hear, voice string) {
	if s, ok := c.Providers.(interface{ Client() *provider.Client }); ok {
		return s.Client().Hear.Title(), s.Client().Voice.Title()
	}
	return "", ""
}
