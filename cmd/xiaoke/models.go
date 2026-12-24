package main

import (
	"bufio"
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"

	"xiaoke/internal/keystore"
	"xiaoke/internal/settings"
	"xiaoke/internal/talk/lines"
)

// openKeys finds where the key is kept, and takes one from standard input if
// that was asked for.
func openKeys(o options, fail func(...any)) *keystore.Store {
	keys, err := keystore.Default()
	if err != nil {
		fail(err)
	}
	if keys.NoFile = keys.NoFile || o.noKeyFile; keys.NoFile {
		if err := keys.Unfile(); err != nil {
			log.Print("an old key file could not be removed: ", err)
		}
	}
	if o.keyStdin {
		line, _ := bufio.NewReader(os.Stdin).ReadString('\n')
		key := strings.TrimSpace(line)
		if !keystore.Valid(key) {
			log.Fatal("标准输入里的 Key 格式无效")
		}
		keys.Session = key
	}
	return keys
}

// openModels reads which models she uses, and says what is wrong with the file.
func openModels(o options, keys *keystore.Store) *settings.Models {
	if _, err := os.Stat(o.models); o.named && err != nil {
		fmt.Printf("没有 %s 这个文件，现在用的是自带的模型设置。\n", o.models)
	}
	models := &settings.Models{File: o.models, Keys: keys}
	if _, wrong := models.Now(); wrong != "" {
		fmt.Println(wrong)
	}
	return models
}

// openVoice gives the models in use for hearing and speaking. They change with
// the settings, between two requests.
func openVoice(o options, models *settings.Models) *lines.Switch {
	voice := &lines.Switch{}
	now := keptLines(o, models)
	voice.Use(now)
	models.Changed = func() {
		next := keptLines(o, models)
		voice.Use(next)
		if next.Voice != now.Voice {
			now = next
			// Her fixed lines in the new voice, before one is needed.
			go func() { _ = next.Prepare(context.Background()) }()
		}
	}
	return voice
}

// keptLines keeps the sound of her fixed lines, for the voice in use.
func keptLines(o options, models *settings.Models) *lines.Kept {
	c := models.Client()
	name := c.Voice.ID + " " + c.Voice.Speaker
	if c.Voice.Base != o.apiBase {
		name += " " + c.Voice.Base
	}
	return &lines.Kept{Providers: c, Dir: filepath.Join(o.data, "lines"), Voice: name, Texts: lines.All}
}
