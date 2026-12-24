package main

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
	"runtime/debug"
	"sync"
	"time"

	"xiaoke/internal/provider"
	"xiaoke/internal/settings"
	"xiaoke/internal/talk/journal"
)

// openRecord begins the record of every word, if -record asks for it, else nil.
func openRecord(o options, models *settings.Models, page string) *journal.Record {
	if o.record == "" {
		return nil
	}
	config, _ := models.Now()
	places := map[provider.Place]string{}
	for p := range config.Places {
		places[p] = config.At(p).Title()
	}
	record, err := journal.New(o.record, map[string]any{"build": built(), "page": page, "places": places})
	if err != nil {
		log.Fatal("-record: ", err)
	}
	fmt.Println("这次的对话会记在：" + record.Path)
	return record
}

// openTrace writes times and counts to the file that -trace names, or is nil.
func openTrace(o options) journal.Trace {
	if o.trace == "" {
		return nil
	}
	var mu sync.Mutex
	return func(r map[string]any) {
		mu.Lock()
		defer mu.Unlock()
		r["at"] = time.Now().UTC().Format(time.RFC3339Nano)
		f, err := os.OpenFile(o.trace, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
		if err != nil {
			log.Print("trace: ", err)
			return
		}
		defer f.Close()
		json.NewEncoder(f).Encode(r)
	}
}

// commit can be set when building, with -ldflags "-X main.commit=…": in a git
// worktree Go does not note it itself.
var commit string

// built says which commit this program is of.
func built() string {
	if commit != "" {
		return commit
	}
	info, ok := debug.ReadBuildInfo()
	if !ok {
		return ""
	}
	v := map[string]string{}
	for _, s := range info.Settings {
		v[s.Key] = s.Value
	}
	if v["vcs.modified"] == "true" {
		return v["vcs.revision"] + " with changes"
	}
	return v["vcs.revision"]
}
