package main

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"hash/crc32"
	"io"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/Wailscord/app/sdk"
	"github.com/klauspost/compress/zstd"
	"github.com/ulikunitz/xz"
)

type zeros struct{}

func (zeros) Read(p []byte) (int, error) {
	clear(p)
	return len(p), nil
}

type file struct{ name, content string }

var sample = []file{{"docs/readme.txt", "hello"}, {"docs/deep/main.go", "package main\n"}, {"a.txt", strings.Repeat("a", 3000)}}

func zipped(t *testing.T, files ...file) []byte {
	var out bytes.Buffer
	w := zip.NewWriter(&out)
	for _, f := range files {
		part, err := w.Create(f.name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := io.WriteString(part, f.content); err != nil {
			t.Fatal(err)
		}
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func bomb(t *testing.T, size int64) []byte {
	var out bytes.Buffer
	w := zip.NewWriter(&out)
	part, err := w.Create("zeros.bin")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := io.CopyN(part, zeros{}, size); err != nil {
		t.Fatal(err)
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func tarred(t *testing.T, files ...file) []byte {
	var out bytes.Buffer
	w := tar.NewWriter(&out)
	for _, f := range files {
		if err := w.WriteHeader(&tar.Header{Name: f.name, Mode: 0o600, Size: int64(len(f.content))}); err != nil {
			t.Fatal(err)
		}
		if _, err := io.WriteString(w, f.content); err != nil {
			t.Fatal(err)
		}
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func packed(t *testing.T, data []byte, open func(io.Writer) (io.WriteCloser, error)) []byte {
	var out bytes.Buffer
	w, err := open(&out)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := w.Write(data); err != nil {
		t.Fatal(err)
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func gzipped(t *testing.T, data []byte) []byte {
	return packed(t, data, func(w io.Writer) (io.WriteCloser, error) { return gzip.NewWriter(w), nil })
}

func rarBlock(header, data []byte) []byte {
	body := append([]byte{byte(len(header))}, header...)
	return append(append(binary.LittleEndian.AppendUint32(nil, crc32.ChecksumIEEE(body)), body...), data...)
}

func stored(name, content string) []byte {
	header := []byte{2, 2, byte(len(content)), 4, byte(len(content)), 0}
	header = binary.LittleEndian.AppendUint32(header, crc32.ChecksumIEEE([]byte(content)))
	header = append(header, 0, 1, byte(len(name)))
	return rarBlock(append(header, name...), []byte(content))
}

func sizes(l listing) map[string]int64 {
	out := map[string]int64{}
	for _, e := range l.Entries {
		if e.Size != nil {
			out[e.Path] = *e.Size
		}
	}
	return out
}

func fixture(t *testing.T, name string) []byte {
	data, err := os.ReadFile(filepath.Join("testdata", name))
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func TestFormats(t *testing.T) {
	want := map[string]int64{"docs/readme.txt": 5, "docs/deep/main.go": 13, "a.txt": 3000}
	archive := tarred(t, sample...)
	for name, data := range map[string][]byte{
		"a.zip": zipped(t, sample...), "a.tar": archive, "a.tar.gz": gzipped(t, archive),
		"a.tar.xz":  packed(t, archive, func(w io.Writer) (io.WriteCloser, error) { return xz.NewWriter(w) }),
		"a.tar.zst": packed(t, archive, func(w io.Writer) (io.WriteCloser, error) { return zstd.NewWriter(w) }),
	} {
		got, err := list(data, name, nil, standard)
		if err != nil || got.Warning != "" || got.Total != 3018 || !reflect.DeepEqual(sizes(got), want) {
			t.Errorf("%s: %+v, %v", name, got, err)
		}
		text, err := read(data, name, nil, "docs/deep/main.go", standard)
		if err != nil || string(text) != "package main\n" {
			t.Errorf("%s: %q, %v", name, text, err)
		}
	}
}

func TestSevenZip(t *testing.T) {
	for _, name := range []string{"lzma2.7z", "lzma.7z", "ppmd.7z"} {
		got, err := list(fixture(t, name), name, nil, standard)
		if found := sizes(got); err != nil || got.Warning != "" || found["docs/readme.txt"] != 14 || found["a.txt"] != 3000 {
			t.Errorf("%s: %+v, %v", name, got, err)
		}
		text, err := read(fixture(t, name), name, nil, "docs/readme.txt", standard)
		if err != nil || string(text) != "hello from 7z\n" {
			t.Errorf("%s: %q, %v", name, text, err)
		}
	}
	if _, err := list(fixture(t, "secret.7z"), "secret.7z", nil, standard); !errors.Is(err, errEncrypted) {
		t.Errorf("encrypted: %v", err)
	}
}

func TestRAR(t *testing.T) {
	data := []byte("Rar!\x1a\x07\x01\x00")
	data = append(data, rarBlock([]byte{1, 0, 0}, nil)...)
	data = append(data, stored("one.txt", "first")...)
	data = append(data, stored("two.txt", "second")...)
	data = append(data, rarBlock([]byte{5, 0, 0}, nil)...)
	got, err := list(data, "a.rar", nil, standard)
	if err != nil || !reflect.DeepEqual(sizes(got), map[string]int64{"one.txt": 5, "two.txt": 6}) {
		t.Fatalf("%+v, %v", got, err)
	}
	if text, err := read(data, "a.rar", nil, "two.txt", standard); err != nil || string(text) != "second" {
		t.Fatalf("%q, %v", text, err)
	}
}

func TestSingleCompressedFile(t *testing.T) {
	data := gzipped(t, []byte("log line"))
	got, err := list(data, "server.log.gz", nil, standard)
	if err != nil || !reflect.DeepEqual(sizes(got), map[string]int64{"server.log": 8}) {
		t.Fatalf("%+v, %v", got, err)
	}
}

func TestBombStopsEarly(t *testing.T) {
	data := bomb(t, 300<<20)
	for name, archive := range map[string][]byte{"plain": data, "tar.gz": gzipped(t, tarred(t, file{"zeros", string(make([]byte, 80<<20))}))} {
		got, err := list(archive, name, nil, standard)
		if err != nil || !got.Bomb || got.Warning == "" || len(got.Entries) != 1 || got.Entries[0].Size != nil {
			t.Errorf("%s: %+v, %v", name, got, err)
		}
		if got.Total > standard.harmless+standard.ratio*int64(len(archive))+1<<20 {
			t.Errorf("%s: unpacked %d bytes before it stopped", name, got.Total)
		}
	}
	if _, err := read(data, "bomb.zip", nil, "zeros.bin", standard); !errors.Is(err, errFileSize) {
		t.Errorf("opened a bomb: %v", err)
	}
}

func TestBombWithFalseSizes(t *testing.T) {
	data := bomb(t, 100<<20)
	directory := bytes.LastIndex(data, []byte("PK\x01\x02"))
	binary.LittleEndian.PutUint32(data[directory+24:], 10)
	got, err := list(data, "bomb.zip", nil, standard)
	if err != nil || got.Warning == "" || len(got.Entries) != 1 || got.Entries[0].Size != nil {
		t.Fatalf("believed the header: %+v, %v", got, err)
	}
}

func TestOverlappingFiles(t *testing.T) {
	data := bomb(t, 1<<20)
	directory := bytes.LastIndex(data, []byte("PK\x01\x02"))
	end := bytes.LastIndex(data, []byte("PK\x05\x06"))
	header := bytes.Clone(data[directory:end])
	const copies = 2000
	out := append(bytes.Clone(data[:directory]), bytes.Repeat(header, copies)...)
	tail := bytes.Clone(data[end:])
	binary.LittleEndian.PutUint16(tail[8:], copies)
	binary.LittleEndian.PutUint16(tail[10:], copies)
	binary.LittleEndian.PutUint32(tail[12:], uint32(copies*len(header)))
	got, err := list(append(out, tail...), "overlap.zip", nil, limits{total: 512 << 20, ratio: 200, harmless: 1 << 20, duration: time.Minute})
	if err != nil || !got.Bomb || len(got.Entries) != copies || got.Entries[1].Path != "zeros (2).bin" {
		t.Fatalf("bomb = %v, %d entries, %v", got.Bomb, len(got.Entries), err)
	}
}

func TestNestedArchives(t *testing.T) {
	data := zipped(t, file{"b.zip", string(zipped(t, file{"c.zip", string(zipped(t, file{"d.zip", string(zipped(t, sample...))}))}))})
	got, err := list(data, "a.zip", []string{"b.zip", "c.zip"}, standard)
	if err != nil || len(got.Entries) != 1 || got.Entries[0].Path != "d.zip" {
		t.Fatalf("%+v, %v", got, err)
	}
	if _, err := list(data, "a.zip", []string{"b.zip", "c.zip", "d.zip"}, standard); err == nil {
		t.Fatal("opened a fourth level")
	}
	inner := zipped(t, file{"bomb.zip", string(bomb(t, 100<<20))})
	if got, err := list(inner, "a.zip", []string{"bomb.zip"}, standard); err != nil || !got.Bomb {
		t.Fatalf("nested bomb: %+v, %v", got, err)
	}
}

func TestLimits(t *testing.T) {
	data := zipped(t, sample...)
	if got, err := list(data, "a.zip", nil, limits{total: 1 << 20, ratio: 200, harmless: 1 << 20, duration: -time.Second}); err != nil || got.Warning != errSlow.Error() || got.Bomb || len(got.Entries) != 3 {
		t.Errorf("time: %+v, %v", got, err)
	}
	if got, err := list(data, "a.zip", nil, limits{total: 1000, ratio: 200, harmless: 1 << 20, duration: time.Minute}); err != nil || got.Warning != errTotal.Error() {
		t.Errorf("total: %+v, %v", got, err)
	}
	var many bytes.Buffer
	w := zip.NewWriter(&many)
	for range maxEntries + 1 {
		if _, err := w.CreateHeader(&zip.FileHeader{Name: "x"}); err != nil {
			t.Fatal(err)
		}
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	if _, err := list(many.Bytes(), "a.zip", nil, standard); !errors.Is(err, errEntries) {
		t.Errorf("entries: %v", err)
	}
}

func TestPaths(t *testing.T) {
	var long []file
	for i := range 100 {
		long = append(long, file{fmt.Sprintf("%d%s", i, strings.Repeat("a", 1<<19)), ""})
	}
	var folders []file
	for i := range maxFolders/50 + 1 {
		folders = append(folders, file{fmt.Sprintf("%d/%sa", i, strings.Repeat("d/", 49)), ""})
	}
	deep := func(levels int) file { return file{strings.Repeat("d/", levels) + "a.txt", "deep"} }
	for name, c := range map[string]struct {
		files []file
		want  error
	}{"long": {long, errPaths}, "folders": {folders, errFolders}, "deep": {[]file{{"ok.txt", ""}, deep(maxLevels + 1)}, errLevels}, "allowed": {[]file{deep(maxLevels)}, nil}} {
		data := gzipped(t, tarred(t, c.files...))
		got, err := list(data, "a.tar.gz", nil, standard)
		if !errors.Is(err, c.want) || c.want != nil && len(got.Entries) != 0 {
			t.Errorf("list %s: %d entries, %v", name, len(got.Entries), err)
		}
		last := c.files[len(c.files)-1].name
		if _, err := read(data, "a.tar.gz", nil, last, standard); !errors.Is(err, c.want) {
			t.Errorf("read %s: %v", name, err)
		}
	}
}

func TestDeclaredMemory(t *testing.T) {
	config := xz.WriterConfig{DictCap: 128 << 20}
	large := packed(t, []byte("tiny"), func(w io.Writer) (io.WriteCloser, error) { return config.NewWriter(w) })
	if _, err := read(large, "a.xz", nil, "a", standard); !errors.Is(err, errMemory) {
		t.Errorf("xz dictionary: %v", err)
	}
	for name, header := range map[string][]byte{
		"files":      {1, 5, 0xf0, 0xff, 0xff, 0xff, 0xff, 0},
		"properties": {0x17, 7, 0x0b, 1, 0, 1, 0x21, 0x21, 0xf0, 0xff, 0xff, 0xff, 0xff},
		"folders":    {0x17, 7, 0x0b, 0xf0, 0xff, 0xff, 0xff, 0xff, 0},
	} {
		data := append([]byte("7z\xbc\xaf\x27\x1c\x00\x04"), make([]byte, 24)...)
		binary.LittleEndian.PutUint64(data[20:], uint64(len(header)))
		binary.LittleEndian.PutUint32(data[28:], crc32.ChecksumIEEE(header))
		binary.LittleEndian.PutUint32(data[8:], crc32.ChecksumIEEE(data[12:32]))
		if _, err := list(append(data, header...), "a.7z", nil, standard); !errors.Is(err, errEntries) {
			t.Errorf("7z %s: %v", name, err)
		}
	}
}

func TestDamagedArchives(t *testing.T) {
	for _, name := range []string{"lzma2.7z", "lzma.7z", "ppmd.7z"} {
		data := fixture(t, name)
		for at := range data {
			broken := bytes.Clone(data)
			broken[at] ^= 0xff
			_, _ = list(broken, name, nil, standard)
			_, _ = list(data[:at], name, nil, standard)
		}
	}
	data := zipped(t, sample...)
	for at := range data {
		broken := bytes.Clone(data)
		broken[at] ^= 0xff
		_, _ = list(broken, "a.zip", nil, standard)
		_, _ = list(data[:at], "a.zip", nil, standard)
	}
}

func TestNames(t *testing.T) {
	seen := newNames()
	for name, want := range map[string]string{"../../etc/passwd": "etc/passwd", `..\win\a.txt`: "win/a.txt", "/abs": "abs", "a\u202egpj.exe": "a_gpj.exe", "": "unnamed"} {
		if got := seen.clean(name); got != want {
			t.Errorf("%q became %q, want %q", name, got, want)
		}
	}
	if first, second := seen.clean("x.txt"), seen.clean("./x.txt"); first == second {
		t.Errorf("two files share the name %q", first)
	}
}

func TestDownload(t *testing.T) {
	folder, calls, content := t.TempDir(), 0, []byte("archive")
	l := &library{folder: folder, fetch: func(_ context.Context, r sdk.FetchRequest) (*sdk.FetchResponse, error) {
		calls++
		return &sdk.FetchResponse{Status: 206}, os.WriteFile(filepath.Join(folder, r.File), content, 0o600)
	}}
	const address = "https://cdn.discordapp.com/attachments/1/2/a.zip"
	for _, query := range []string{"?ex=1", "?ex=2"} {
		data, err := l.load(t.Context(), address+query)
		if err != nil || string(data) != "archive" || calls != 1 {
			t.Fatalf("%q after %d requests, %v", data, calls, err)
		}
	}
	for _, other := range []string{"http://cdn.discordapp.com/attachments/1/2/a.zip", "https://cdn.discordapp.com.evil.test/attachments/1/2/a.zip", "https://127.0.0.1/attachments/a.zip", "https://cdn.discordapp.com/avatars/1.png"} {
		if _, err := l.load(t.Context(), other); err == nil {
			t.Errorf("fetched %s", other)
		}
	}
	content = make([]byte, maxArchive+1)
	if _, err := l.load(t.Context(), "https://cdn.discordapp.com/attachments/1/3/large.zip"); err == nil {
		t.Error("accepted an archive over the limit")
	}
	if left, err := os.ReadDir(folder); err != nil || len(left) != 0 {
		t.Errorf("files stayed behind: %v, %v", left, err)
	}
}
