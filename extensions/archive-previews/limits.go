package main

import (
	"io"
	"time"
)

const (
	maxArchive    = 64 << 20
	maxFile       = 16 << 20
	maxDictionary = 64 << 20
	maxEntries    = 20_000
	maxDepth      = 2
	maxPaths      = 4 << 20
	maxLevels     = 100
	maxFolders    = 400_000
)

type limits struct {
	total    int64
	ratio    int64
	harmless int64
	duration time.Duration
}

var standard = limits{total: 512 << 20, ratio: 200, harmless: 32 << 20, duration: 20 * time.Second}

type problem string

func (p problem) Error() string { return string(p) }

const (
	errBomb      = problem("this archive unpacks to far more than its size, so it may be a ZIP bomb")
	errTotal     = problem("this archive unpacks to more than 512 MB")
	errSlow      = problem("unpacking this archive takes too long")
	errEntries   = problem("this archive has more than 20,000 entries")
	errFileSize  = problem("this file is larger than 16 MB")
	errMemory    = problem("this archive needs too much memory")
	errEncrypted = problem("this archive has a password")
	errMethod    = problem("this archive uses a compression that can't be previewed")
	errVolumes   = problem("this archive continues in another file")
	errDamaged   = problem("this archive is damaged")
	errUnknown   = problem("this is not an archive the preview knows")
	errDepth     = problem("the preview opens at most 3 archives inside each other")
	errMissing   = problem("the archive has no such file")
	errPaths     = problem("the file names in this archive are too long")
	errLevels    = problem("this archive has more than 100 folders inside each other")
	errFolders   = problem("this archive has too many folders")
	errStop      = problem("stop")
)

type budget struct {
	limits
	packed   int64
	deadline time.Time
	files    int64
	streams  int64
	dead     error
}

func newBudget(l limits, packed int) *budget {
	return &budget{limits: l, packed: int64(packed), deadline: time.Now().Add(l.duration)}
}

func (b *budget) spend(used *int64, n int) error {
	*used += int64(n)
	switch {
	case b.dead != nil:
	case *used > b.harmless && *used/b.ratio > b.packed:
		b.dead = errBomb
	case *used > b.total:
		b.dead = errTotal
	case time.Now().After(b.deadline):
		b.dead = errSlow
	}
	return b.dead
}

type meter struct {
	io.Reader
	b    *budget
	used *int64
}

func (m meter) Read(p []byte) (int, error) {
	n, err := m.Reader.Read(p)
	if over := m.b.spend(m.used, n); over != nil {
		return 0, over
	}
	return n, err
}

func (b *budget) file(r io.Reader) io.Reader { return meter{r, b, &b.files} }

func (b *budget) stream(r io.Reader) io.Reader { return meter{r, b, &b.streams} }
