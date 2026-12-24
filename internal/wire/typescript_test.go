package wire

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"
)

var update = flag.Bool("update", false, "write the page's types anew")

const page = "../../page/src/program/messages.ts"

// The page's types are written from these ones, so the two can never differ.
func TestThePageHasTheSameTypes(t *testing.T) {
	want := []byte(typescript())
	if *update {
		if err := os.WriteFile(page, want, 0o644); err != nil {
			t.Fatal(err)
		}
		return
	}
	got, err := os.ReadFile(page)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(got, want) {
		t.Errorf("%s is not up to date: go test ./internal/wire -update", page)
	}
}

func TestWhatIsWrittenCanBeRead(t *testing.T) {
	for _, m := range []Message{Talk{Turn: 3, Rate: 16000, More: true}, Key{}, Pose{Now: "站着"}, Mirrored{ID: 2, JPEG: []byte("x")}} {
		b, err := Encode(m)
		if err != nil {
			t.Fatal(err)
		}
		got, err := Read(b)
		if err != nil || !reflect.DeepEqual(got, m) {
			t.Errorf("%s became %#v, %v", b, got, err)
		}
	}
	if _, err := Read([]byte(`{"type":"from the future"}`)); err == nil {
		t.Error("a message that nobody knows was read")
	}
}

// ---- writing TypeScript --------------------------------------------------------

type writer struct {
	out    strings.Builder
	todo   []reflect.Type
	known  map[reflect.Type]bool
	unions []string
}

func typescript() string {
	w := &writer{known: map[reflect.Type]bool{}}
	w.out.WriteString(`// What the program and this page say to each other. Do not change this file: it is
// written from internal/wire, where each message is explained. After a change there:
//
//   go test ./internal/wire -update
`)
	var from []Message
	for _, read := range fromPage {
		m, err := read([]byte("{}"))
		if err != nil {
			panic(err)
		}
		from = append(from, m)
	}
	slices.SortFunc(from, func(a, b Message) int { return strings.Compare(a.Kind(), b.Kind()) })
	w.messages("ToPage", "What the program tells the page.", ToPage)
	w.messages("FromPage", "What the page tells the program.", from)
	for _, v := range []any{Settings{}, Files{}, KeyLeft{}, NewKey{}, KeyKept{}, SignInAt{}, NewSlot{}, SlotsTaken{}, NotTaken{}, Problem{}} {
		w.name(reflect.TypeOf(v))
	}
	for len(w.todo) > 0 {
		next := w.todo[0]
		w.todo = w.todo[1:]
		w.define(next, "")
	}
	return w.out.String()
}

func (w *writer) messages(name, about string, all []Message) {
	var names []string
	for _, m := range all {
		t := reflect.TypeOf(m)
		w.known[t] = true
		w.define(t, m.Kind())
		names = append(names, t.Name())
	}
	fmt.Fprintf(&w.out, "\n/** %s */\nexport type %s =\n  | %s;\n", about, name, strings.Join(names, "\n  | "))
}

// define writes one type; kind is that of a message.
func (w *writer) define(t reflect.Type, kind string) {
	if v, ok := reflect.Zero(t).Interface().(interface{ Values() []string }); ok {
		var all []string
		for _, s := range v.Values() {
			all = append(all, fmt.Sprintf("%q", s))
		}
		line := fmt.Sprintf("\nexport type %s = %s;\n", t.Name(), strings.Join(all, " | "))
		if len(line) > 82 {
			line = fmt.Sprintf("\nexport type %s =\n  | %s;\n", t.Name(), strings.Join(all, "\n  | "))
		}
		w.out.WriteString(line)
		return
	}
	var fields []string
	if kind != "" {
		fields = append(fields, fmt.Sprintf("type: %q", kind))
	}
	for f := range t.Fields() {
		name, options, _ := strings.Cut(f.Tag.Get("json"), ",")
		if strings.Contains(options, "omitempty") {
			name += "?"
		}
		fields = append(fields, name+": "+w.name(f.Type))
	}
	if len(fields) == 1 {
		fmt.Fprintf(&w.out, "\nexport type %s = { %s };\n", t.Name(), fields[0])
		return
	}
	fmt.Fprintf(&w.out, "\nexport type %s = {\n  %s;\n};\n", t.Name(), strings.Join(fields, ";\n  "))
}

// name is how a type is called in TypeScript. One of ours is written later.
func (w *writer) name(t reflect.Type) string {
	switch t {
	case reflect.TypeFor[time.Time]():
		return "string"
	case reflect.TypeFor[json.RawMessage]():
		return "unknown"
	case reflect.TypeFor[[]byte]():
		return "string" // base64
	}
	if t.PkgPath() != "" && (t.Kind() == reflect.Struct || t.Kind() == reflect.String) {
		if !w.known[t] {
			w.known[t] = true
			w.todo = append(w.todo, t)
		}
		return t.Name()
	}
	switch t.Kind() {
	case reflect.String:
		return "string"
	case reflect.Bool:
		return "boolean"
	case reflect.Int, reflect.Int64, reflect.Float64:
		return "number"
	case reflect.Slice:
		return w.name(t.Elem()) + "[]"
	case reflect.Map:
		return "Record<string, " + w.name(t.Elem()) + ">"
	case reflect.Pointer:
		if t.Elem().Kind() == reflect.Struct {
			return w.name(t.Elem()) // with omitempty: it may be missing
		}
		return w.name(t.Elem()) + " | null"
	}
	panic("no TypeScript for " + t.String())
}
