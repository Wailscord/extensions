package main

import (
	"archive/tar"
	"bufio"
	"bytes"
	"compress/bzip2"
	"compress/gzip"
	"errors"
	"io"
	"path"
	"strings"

	"github.com/klauspost/compress/zstd"
	"github.com/nwaples/rardecode/v2"
	"github.com/ulikunitz/xz"
	"github.com/ulikunitz/xz/lzma"
)

type entry struct {
	name string
	dir  bool
	open func() (io.Reader, error)
}

type visitor func(entry) error

func opened(r io.Reader) func() (io.Reader, error) {
	return func() (io.Reader, error) { return r, nil }
}

func walk(data []byte, name string, b *budget, visit visitor) (err error) {
	defer func() {
		if recover() != nil {
			err = errDamaged
		}
	}()
	starts := func(magic string) bool { return bytes.HasPrefix(data, []byte(magic)) }
	r := bytes.NewReader(data)
	switch {
	case starts("PK\x03\x04"), starts("PK\x05\x06"):
		return walkZIP(data, b, visit)
	case starts("Rar!\x1a\x07"):
		return walkRAR(r, b, visit)
	case starts("7z\xbc\xaf\x27\x1c"):
		return walk7z(data, b, visit)
	case starts("\x1f\x8b"):
		gz, err := gzip.NewReader(r)
		if err != nil {
			return err
		}
		return walkStream(gz, name, b, visit)
	case starts("BZh"):
		return walkStream(bzip2.NewReader(r), name, b, visit)
	case starts("\xfd7zXZ\x00"):
		x, err := openXZ(r)
		if err != nil {
			return err
		}
		return walkStream(x, name, b, visit)
	case starts("\x28\xb5\x2f\xfd"):
		z, err := openZstandard(r)
		if err != nil {
			return err
		}
		defer z.Close()
		return walkStream(z, name, b, visit)
	case isTAR(data):
		return walkTAR(r, b, visit)
	}
	return errUnknown
}

func openXZ(r io.Reader) (io.Reader, error) {
	return xz.ReaderConfig{DictCap: maxDictionary}.NewReader(r)
}

func openZstandard(r io.Reader) (*zstd.Decoder, error) {
	return zstd.NewReader(r, zstd.WithDecoderConcurrency(1), zstd.WithDecoderLowmem(true),
		zstd.WithDecoderMaxWindow(maxDictionary), zstd.WithDecoderMaxMemory(uint64(standard.total)))
}

func isTAR(head []byte) bool { return len(head) >= 512 && string(head[257:262]) == "ustar" }

func walkStream(r io.Reader, name string, b *budget, visit visitor) error {
	in := bufio.NewReaderSize(b.stream(r), 4096)
	head, err := in.Peek(512)
	if err != nil && err != io.EOF {
		return err
	}
	if isTAR(head) {
		return walkTAR(in, b, visit)
	}
	base := path.Base(name)
	return visit(entry{name: strings.TrimSuffix(base, path.Ext(base)), open: opened(b.file(in))})
}

func walkTAR(r io.Reader, b *budget, visit visitor) error {
	in := tar.NewReader(r)
	for {
		h, err := in.Next()
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
		switch h.Typeflag {
		case tar.TypeDir, tar.TypeReg, tar.TypeGNUSparse:
			if err := visit(entry{name: h.Name, dir: h.Typeflag == tar.TypeDir, open: opened(b.file(in))}); err != nil {
				return err
			}
		}
	}
}

func walkRAR(r io.Reader, b *budget, visit visitor) error {
	in, err := rardecode.NewReader(r, rardecode.MaxDictionarySize(maxDictionary))
	if err != nil {
		return err
	}
	for {
		h, err := in.Next()
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
		if h.Encrypted || h.HeaderEncrypted {
			return errEncrypted
		}
		content := b.file(in)
		if err := visit(entry{name: h.Name, dir: h.IsDir, open: opened(content)}); err != nil {
			return err
		}
		if _, err := io.Copy(io.Discard, content); err != nil {
			return err
		}
	}
}

func explain(err error) error {
	var known problem
	var dictionary *lzma.ErrDictSize
	switch {
	case errors.As(err, &known):
		return known
	case errors.As(err, &dictionary), errors.Is(err, rardecode.ErrDictionaryTooLarge), errors.Is(err, zstd.ErrWindowSizeExceeded), errors.Is(err, zstd.ErrDecoderSizeExceeded):
		return errMemory
	case errors.Is(err, rardecode.ErrArchiveEncrypted), errors.Is(err, rardecode.ErrArchivedFileEncrypted):
		return errEncrypted
	case errors.Is(err, rardecode.ErrMultiVolume):
		return errVolumes
	}
	return errDamaged
}
