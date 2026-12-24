// Package lines is what she says in words that are always the same, for which no
// model is needed, and the sound of it. Begin here: a line that is changed or
// added in this file or in aloud.json gets its sound by itself.
//
//	lines.go    the words
//	aloud.json  the words for what has gone wrong or has happened, by their names
//	kept.go     their sound, made once for each voice and kept on this computer
//	switch.go   the voice in use, which may change between two requests
package lines

import (
	_ "embed"
	"encoding/json"
	"maps"
	"slices"
)

//go:embed aloud.json
var aloudJSON []byte

// Aloud is what she says when something has happened, by its name in the
// page's notices (page/src/texts/notices.ts), which read the same file.
var Aloud = func() map[string]string {
	m := map[string]string{}
	if err := json.Unmarshal(aloudJSON, &m); err != nil {
		panic(err)
	}
	return m
}()

// Offers are what she says by herself at 刚好, in turn. They claim nothing
// about the picture. One clause each, so that each is one piece of sound.
var Offers = []string{
	"要不要我帮你看看？",
	"想不想一起琢磨一下？",
	"需要的话就叫我帮忙。",
}

// Looking are the few words she says at once when she takes a picture along,
// because the answer needs some seconds.
var Looking = []string{"我看看啊。", "嗯，我瞧瞧。", "让我看一眼。"}

const (
	// Slow is what she says when the answer has not come.
	Slow = "看了半天还没看明白，再问我一次好吗？"
	// ToAct is what she says before she uses the mouse.
	ToAct = "我要动了。"
	// Trouble is what she says when that has failed.
	Trouble = "出了点问题，我先停手。"
)

// All is everything she says without a model.
var All = slices.Concat(slices.Sorted(maps.Values(Aloud)), []string{Slow, ToAct, Trouble}, Offers, Looking)
