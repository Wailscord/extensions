package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"runtime/debug"
	"strings"
	"sync"
	"time"

	"github.com/Wailscord/app/sdk"
)

const (
	memoryTarget = 256 << 20
	keep         = 5 * time.Minute
)

type request struct {
	URL    string   `json:"url"`
	Name   string   `json:"name"`
	Inside []string `json:"inside"`
	Path   string   `json:"path"`
}

type fetcher func(ctx context.Context, r sdk.FetchRequest) (*sdk.FetchResponse, error)

type library struct {
	mu     sync.Mutex
	fetch  fetcher
	folder string
	key    string
	data   []byte
	timer  *time.Timer
}

func main() {
	debug.SetMemoryLimit(memoryTarget)
	sdk.Run(func(_ context.Context, h *sdk.Host) error {
		l := &library{fetch: h.Fetch, folder: h.DataDir()}
		h.Handle("list", l.handle(func(data []byte, in request) (any, error) { return list(data, in.Name, in.Inside, standard) }))
		h.Handle("read", l.handle(func(data []byte, in request) (any, error) { return read(data, in.Name, in.Inside, in.Path, standard) }))
		return nil
	})
}

func (l *library) handle(run func(data []byte, in request) (any, error)) sdk.HandlerFunc {
	return func(ctx context.Context, args json.RawMessage) (any, error) {
		var in request
		if err := json.Unmarshal(args, &in); err != nil {
			return nil, err
		}
		l.mu.Lock()
		defer l.mu.Unlock()
		data, err := l.load(ctx, in.URL)
		if err != nil {
			return nil, err
		}
		return run(data, in)
	}
}

func (l *library) load(ctx context.Context, address string) ([]byte, error) {
	u, err := url.Parse(address)
	if err != nil || u.Scheme != "https" || u.Host != "cdn.discordapp.com" && u.Host != "media.discordapp.net" ||
		!strings.HasPrefix(u.Path, "/attachments/") && !strings.HasPrefix(u.Path, "/ephemeral-attachments/") {
		return nil, errors.New("only files from Discord have a preview")
	}
	if l.timer != nil {
		l.timer.Stop()
	}
	l.timer = time.AfterFunc(keep, l.forget)
	if l.key == u.Path {
		return l.data, nil
	}
	l.key, l.data = "", nil
	data, err := download(ctx, l.fetch, l.folder, address)
	if err != nil {
		return nil, err
	}
	l.key, l.data = u.Path, data
	return data, nil
}

func (l *library) forget() {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.key, l.data = "", nil
	debug.FreeOSMemory()
}

func download(ctx context.Context, fetch fetcher, folder, address string) ([]byte, error) {
	const name = "archive"
	res, err := fetch(ctx, sdk.FetchRequest{URL: address, File: name, Headers: map[string][]string{"Range": {fmt.Sprintf("bytes=0-%d", maxArchive)}}})
	path := filepath.Join(folder, name)
	defer os.Remove(path)
	switch {
	case err != nil:
		return nil, errors.New("could not download the archive")
	case res.Status != 200 && res.Status != 206:
		return nil, fmt.Errorf("Discord answered with status %d", res.Status)
	}
	info, err := os.Stat(path)
	if err != nil {
		return nil, err
	}
	if info.Size() > maxArchive {
		return nil, errors.New("archives over 64 MB have no preview")
	}
	return os.ReadFile(path)
}
