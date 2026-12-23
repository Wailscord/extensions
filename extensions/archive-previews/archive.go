package main

import (
	"errors"
	"fmt"
	"io"
	"path"
	"strings"
	"unicode"
)

type listedFile struct {
	Path string `json:"path"`
	Dir  bool   `json:"dir,omitempty"`
	Size *int64 `json:"size,omitempty"`
}

type listing struct {
	Entries []listedFile `json:"entries"`
	Total   int64        `json:"total"`
	Bomb    bool         `json:"bomb,omitempty"`
	Warning string       `json:"warning,omitempty"`
}

type names struct {
	seen    map[string]int
	bytes   int
	folders int
}

func newNames() *names { return &names{seen: map[string]int{}} }

func (n *names) add(name string) (string, error) {
	if n.bytes += len(name); n.bytes > maxPaths {
		return "", errPaths
	}
	name = n.clean(name)
	levels := strings.Count(name, "/")
	if levels > maxLevels {
		return "", errLevels
	}
	if n.folders += levels; n.folders > maxFolders {
		return "", errFolders
	}
	return name, nil
}

func (n *names) clean(name string) string {
	name = strings.Map(func(r rune) rune {
		switch {
		case r == '\\':
			return '/'
		case unicode.IsControl(r) || unicode.Is(unicode.Cf, r) || r == unicode.ReplacementChar:
			return '_'
		}
		return r
	}, name)
	name = strings.TrimPrefix(path.Clean("/"+name), "/")
	if name == "" {
		name = "unnamed"
	}
	n.seen[name]++
	if count := n.seen[name]; count > 1 {
		ext := path.Ext(name)
		return n.clean(fmt.Sprintf("%s (%d)%s", strings.TrimSuffix(name, ext), count, ext))
	}
	return name
}

func descend(data []byte, name string, inside []string, b *budget) ([]byte, string, error) {
	if len(inside) > maxDepth {
		return nil, "", errDepth
	}
	for _, next := range inside {
		inner, err := extract(data, name, next, maxArchive, b)
		if err != nil {
			return nil, "", err
		}
		data, name = inner, next
	}
	return data, name, nil
}

func extract(data []byte, name, wanted string, limit int64, b *budget) ([]byte, error) {
	var out []byte
	seen := newNames()
	err := walk(data, name, b, func(e entry) error {
		if found, err := seen.add(e.name); err != nil || found != wanted || e.dir {
			return err
		}
		r, err := e.open()
		if err != nil {
			return err
		}
		if out, err = io.ReadAll(io.LimitReader(r, limit+1)); err != nil {
			return err
		}
		if int64(len(out)) > limit {
			return errFileSize
		}
		return errStop
	})
	if errors.Is(err, errStop) {
		return out, nil
	}
	if b.dead != nil {
		return nil, b.dead
	}
	if err != nil {
		return nil, explain(err)
	}
	return nil, errMissing
}

func list(data []byte, name string, inside []string, l limits) (listing, error) {
	b := newBudget(l, len(data))
	data, name, err := descend(data, name, inside, b)
	if err != nil {
		return listing{}, err
	}
	found := listing{Entries: []listedFile{}}
	seen := newNames()
	err = walk(data, name, b, func(e entry) error {
		if len(found.Entries) == maxEntries {
			return errEntries
		}
		path, err := seen.add(e.name)
		if err != nil {
			return err
		}
		found.Entries = append(found.Entries, listedFile{Path: path, Dir: e.dir})
		if e.dir || b.dead != nil {
			return nil
		}
		size, err := measure(e)
		found.Total += size
		if err == nil {
			found.Entries[len(found.Entries)-1].Size = &size
		} else if b.dead == nil {
			found.Warning = explain(err).Error()
		}
		return nil
	})
	if b.dead != nil {
		err = b.dead
	}
	if err != nil {
		err = explain(err)
		if len(found.Entries) == 0 && err != errBomb || err == errPaths || err == errLevels || err == errFolders {
			return listing{}, err
		}
		found.Bomb, found.Warning = err == errBomb, err.Error()
	}
	return found, nil
}

func measure(e entry) (int64, error) {
	r, err := e.open()
	if err != nil {
		return 0, err
	}
	return io.Copy(io.Discard, r)
}

func read(data []byte, name string, inside []string, wanted string, l limits) ([]byte, error) {
	b := newBudget(l, len(data))
	data, name, err := descend(data, name, inside, b)
	if err != nil {
		return nil, err
	}
	return extract(data, name, wanted, maxFile, b)
}
