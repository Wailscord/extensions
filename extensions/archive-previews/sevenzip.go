package main

import (
	"bytes"
	"encoding/binary"
	"io"

	"github.com/bodgit/sevenzip"
	"github.com/stangelandcl/ppmd"
	"github.com/ulikunitz/xz/lzma"
)

const maxHeader = 16 << 20

var unpacking struct {
	b      *budget
	header bool
}

type decoded struct {
	io.Reader
	source io.Closer
}

func (d decoded) Close() error { return d.source.Close() }

func register(method string, open func(properties []byte, size uint64, r io.Reader) (io.Reader, error)) {
	sevenzip.RegisterDecompressor([]byte(method), func(properties []byte, size uint64, in []io.ReadCloser) (io.ReadCloser, error) {
		if len(in) != 1 {
			return nil, errDamaged
		}
		r, err := open(properties, size, in[0])
		if err != nil {
			return nil, explain(err)
		}
		r = unpacking.b.stream(r)
		if unpacking.header {
			header, err := io.ReadAll(io.LimitReader(r, int64(min(size, maxHeader))))
			if err != nil {
				return nil, err
			}
			if err := check7zHeader(header); err != nil {
				return nil, err
			}
			r = bytes.NewReader(header)
		}
		return decoded{r, in[0]}, nil
	})
}

func unsupported([]byte, uint64, io.Reader) (io.Reader, error) { return nil, errMethod }

func init() {
	register("\x03\x01\x01", func(properties []byte, size uint64, r io.Reader) (io.Reader, error) {
		header := binary.LittleEndian.AppendUint64(bytes.Clone(properties), size)
		return lzma.ReaderConfig{DictCap: maxDictionary}.NewReader(io.MultiReader(bytes.NewReader(header), r))
	})
	register("\x21", func(properties []byte, _ uint64, r io.Reader) (io.Reader, error) {
		if len(properties) != 1 || properties[0] > 40 {
			return nil, errDamaged
		}
		dictionary := (2 | int64(properties[0]&1)) << (properties[0]/2 + 11)
		if dictionary > maxDictionary {
			return nil, errMemory
		}
		return lzma.Reader2Config{DictCap: int(dictionary)}.NewReader2(r)
	})
	register("\x03\x04\x01", func(properties []byte, size uint64, r io.Reader) (io.Reader, error) {
		if len(properties) != 5 {
			return nil, errDamaged
		}
		memory := binary.LittleEndian.Uint32(properties[1:])
		if memory > maxDictionary {
			return nil, errMemory
		}
		in, err := ppmd.NewH7zReader(r, int(properties[0]), int(memory), int(min(size, uint64(standard.total)+1)))
		return &in, err
	})
	register("\x04\xf7\x11\x01", func(_ []byte, _ uint64, r io.Reader) (io.Reader, error) { return openZstandard(r) })
	register("\x04\xf7\x11\x02", unsupported)
	register("\x04\xf7\x11\x04", unsupported)
	register("\x06\xf1\x07\x01", func([]byte, uint64, io.Reader) (io.Reader, error) { return nil, errEncrypted })
}

func walk7z(data []byte, b *budget, visit visitor) error {
	header, err := raw7zHeader(data)
	if err != nil {
		return err
	}
	if err := check7zHeader(header); err != nil {
		return err
	}
	unpacking.b, unpacking.header = b, true
	in, err := sevenzip.NewReader(bytes.NewReader(data), int64(len(data)))
	unpacking.header = false
	if err != nil {
		return err
	}
	for _, f := range in.File {
		var content io.ReadCloser
		err := visit(entry{name: f.Name, dir: f.FileInfo().IsDir(), open: func() (io.Reader, error) {
			var err error
			if content, err = f.Open(); err != nil {
				return nil, err
			}
			return b.file(content), nil
		}})
		if content != nil {
			content.Close()
		}
		if err != nil {
			return err
		}
	}
	return nil
}

func raw7zHeader(data []byte) ([]byte, error) {
	if len(data) < 32 {
		return nil, errDamaged
	}
	rest := uint64(len(data) - 32)
	offset, size := binary.LittleEndian.Uint64(data[12:]), binary.LittleEndian.Uint64(data[20:])
	if offset > rest || size > rest-offset || size == 0 {
		return nil, errDamaged
	}
	return data[32+offset:][:size], nil
}

type headerReader struct {
	data []byte
	err  error
}

func (r *headerReader) fail(err error) {
	if r.err == nil {
		r.err = err
	}
	r.data = nil
}

func (r *headerReader) skip(n int) []byte {
	if n < 0 || n > len(r.data) {
		r.fail(errDamaged)
		return nil
	}
	out := r.data[:n]
	r.data = r.data[n:]
	return out
}

func (r *headerReader) byte() byte {
	if b := r.skip(1); b != nil {
		return b[0]
	}
	return 0
}

func (r *headerReader) number() uint64 {
	first := r.byte()
	var value uint64
	for i := range 8 {
		if first&(0x80>>i) == 0 {
			return value | uint64(first&(0x7f>>i))<<(8*i)
		}
		value |= uint64(r.byte()) << (8 * i)
	}
	return value
}

func (r *headerReader) count(limit int) int {
	n := r.number()
	if n > uint64(limit) {
		r.fail(errEntries)
		return 0
	}
	return int(n)
}

func (r *headerReader) numbers(n int) {
	for range n {
		r.number()
	}
}

func (r *headerReader) digests(n int) []bool {
	defined := make([]bool, n)
	all := r.byte() != 0
	var bits byte
	known := 0
	for i := range defined {
		if !all && i%8 == 0 {
			bits = r.byte()
		}
		if defined[i] = all || bits&(0x80>>(i%8)) != 0; defined[i] {
			known++
		}
	}
	r.skip(4 * known)
	return defined
}

type folders struct {
	outputs int
	sums    []bool
}

func (r *headerReader) folder() int {
	const maxCoders = 32
	in, out := 0, 0
	for range r.count(maxCoders) {
		flags := r.byte()
		r.skip(int(flags & 0xf))
		inputs, outputs := 1, 1
		if flags&0x10 != 0 {
			inputs, outputs = r.count(maxCoders), r.count(maxCoders)
		}
		if flags&0x20 != 0 {
			r.skip(r.count(1 << 10))
		}
		in, out = in+inputs, out+outputs
	}
	r.numbers(2 * max(0, out-1))
	if packed := in - out + 1; packed > 1 {
		r.numbers(packed)
	}
	return out
}

func (r *headerReader) unpackInfo() folders {
	if r.byte() != 0x0b {
		r.fail(errDamaged)
	}
	n := r.count(maxEntries)
	if r.byte() != 0 {
		r.fail(errDamaged)
	}
	found := folders{sums: make([]bool, n)}
	for range n {
		found.outputs += r.folder()
	}
	if r.byte() != 0x0c {
		r.fail(errDamaged)
	}
	r.numbers(found.outputs)
	id := r.byte()
	if id == 0x0a {
		found.sums = r.digests(n)
		id = r.byte()
	}
	if id != 0 {
		r.fail(errDamaged)
	}
	return found
}

func (r *headerReader) substreams(found folders) {
	files := make([]int, len(found.sums))
	for i := range files {
		files[i] = 1
	}
	id := r.byte()
	total := len(files)
	if id == 0x0d {
		total = 0
		for i := range files {
			files[i] = r.count(maxEntries - total)
			total += files[i]
		}
		id = r.byte()
	}
	unknown := 0
	for i, n := range files {
		if n != 1 || !found.sums[i] {
			unknown += n
		}
	}
	if id == 0x09 {
		for _, n := range files {
			r.numbers(max(0, n-1))
		}
		id = r.byte()
	}
	if id == 0x0a {
		r.digests(unknown)
		id = r.byte()
	}
	if id != 0 {
		r.fail(errDamaged)
	}
}

func (r *headerReader) streams() {
	var found folders
	for r.err == nil {
		switch r.byte() {
		case 0x06:
			r.number()
			n := r.count(maxEntries)
			id := r.byte()
			if id == 0x09 {
				r.numbers(n)
				id = r.byte()
			}
			if id == 0x0a {
				r.digests(n)
				id = r.byte()
			}
			if id != 0 {
				r.fail(errDamaged)
			}
		case 0x07:
			found = r.unpackInfo()
		case 0x08:
			r.substreams(found)
		case 0x00:
			return
		default:
			r.fail(errDamaged)
		}
	}
}

func check7zHeader(header []byte) error {
	r := headerReader{data: header}
	switch r.byte() {
	case 0x17:
		r.streams()
	case 0x01:
		id := r.byte()
		if id == 0x04 {
			r.streams()
			id = r.byte()
		}
		if id == 0x05 {
			r.count(maxEntries)
		} else if id != 0 {
			r.fail(errDamaged)
		}
	default:
		return errDamaged
	}
	return r.err
}
