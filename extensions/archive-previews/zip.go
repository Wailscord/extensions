package main

import (
	"archive/zip"
	"bytes"
	"compress/bzip2"
	"encoding/binary"
	"errors"
	"io"
)

const (
	directoryHeader = 46
	directoryEnd    = 22
	directoryEnd64  = 56
	locator64       = 20
)

func directoryStart(data []byte) (uint64, error) {
	end := bytes.LastIndex(data[max(0, len(data)-directoryEnd-65535):], []byte("PK\x05\x06"))
	if end < 0 {
		return 0, zip.ErrFormat
	}
	end += max(0, len(data)-directoryEnd-65535)
	if len(data)-end < directoryEnd {
		return 0, zip.ErrFormat
	}
	size, at := uint64(binary.LittleEndian.Uint32(data[end+12:])), uint64(end)
	if locator := end - locator64; locator >= 0 && bytes.HasPrefix(data[locator:], []byte("PK\x06\x07")) {
		at = binary.LittleEndian.Uint64(data[locator+8:])
		if at > uint64(len(data)-directoryEnd64) {
			return 0, zip.ErrFormat
		}
		size = binary.LittleEndian.Uint64(data[at+40:])
	}
	if size > at {
		return 0, zip.ErrFormat
	}
	return at - size, nil
}

func checkDirectory(data []byte) error {
	at, err := directoryStart(data)
	if err != nil {
		return err
	}
	rest := data[at:]
	for count := 0; len(rest) >= directoryHeader && bytes.HasPrefix(rest, []byte("PK\x01\x02")); count++ {
		if count == maxEntries {
			return errEntries
		}
		size := directoryHeader
		for _, field := range []int{28, 30, 32} {
			size += int(binary.LittleEndian.Uint16(rest[field:]))
		}
		rest = rest[min(size, len(rest)):]
	}
	return nil
}

func walkZIP(data []byte, b *budget, visit visitor) error {
	if err := checkDirectory(data); err != nil {
		return err
	}
	in, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil && !errors.Is(err, zip.ErrInsecurePath) {
		return err
	}
	in.RegisterDecompressor(12, func(r io.Reader) io.ReadCloser { return io.NopCloser(bzip2.NewReader(r)) })
	in.RegisterDecompressor(93, func(r io.Reader) io.ReadCloser {
		z, err := openZstandard(r)
		if err != nil {
			return failed{err}
		}
		return z.IOReadCloser()
	})
	in.RegisterDecompressor(95, func(r io.Reader) io.ReadCloser {
		x, err := openXZ(r)
		if err != nil {
			return failed{err}
		}
		return io.NopCloser(x)
	})
	for _, f := range in.File {
		err := visit(entry{name: f.Name, dir: f.FileInfo().IsDir(), open: func() (io.Reader, error) {
			if f.Flags&1 != 0 {
				return nil, errEncrypted
			}
			r, err := f.Open()
			if errors.Is(err, zip.ErrAlgorithm) {
				return nil, errMethod
			}
			if err != nil {
				return nil, err
			}
			return b.file(r), nil
		}})
		if err != nil {
			return err
		}
	}
	return nil
}

type failed struct{ err error }

func (f failed) Read([]byte) (int, error) { return 0, f.err }
func (f failed) Close() error             { return nil }
