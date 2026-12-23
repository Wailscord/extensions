# ArchivePreviews

Shows what is inside an archive without saving it. It knows ZIP, RAR, 7z, TAR, GZ, BZ2, XZ and ZST. You can open text and pictures, open archives inside the archive, and save single files.

It unpacks everything once to measure the real sizes, and never trusts the ones in the archive. If an archive unpacks to more than 200 times its size, it stops and warns you about a ZIP bomb. These limits apply too:

- 64 MB for the archive and 512 MB unpacked
- 16 MB for a file you open or save
- 4 MB for all file names together, 100 folders inside each other and 400,000 folders when the ones in each path are added up
- 20,000 entries, 3 archives inside each other, 20 seconds and 64 MB for the dictionary of the compression

Archives with a password or in several parts have no preview.

AI agents can use the tools `list` and `read`.

Based on [ZipPreview](https://github.com/Equicord/Equicord/tree/main/src/equicordplugins/zipPreview) from Equicord by justjxke.
