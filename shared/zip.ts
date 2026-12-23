export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

const UTF8 = 0x0800, VERSION = 20, LOCAL = 30, CENTRAL = 46, END = 22, MAX_ENTRIES = 0xffff;
const TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosTime(date: Date): number {
  const time = date.getHours() << 11 | date.getMinutes() << 5 | date.getSeconds() >> 1;
  const day = Math.max(0, date.getFullYear() - 1980) << 9 | date.getMonth() + 1 << 5 | date.getDate();
  return (day << 16 | time) >>> 0;
}

export function createZip(entries: readonly ZipEntry[], date = new Date()): Uint8Array<ArrayBuffer> {
  if (entries.length > MAX_ENTRIES) throw new RangeError("A ZIP file can have up to 65535 files.");
  const names = entries.map(({ name }) => new TextEncoder().encode(name));
  const size = entries.reduce((sum, { data }, index) => sum + LOCAL + CENTRAL + 2 * names[index].length + data.length, END);
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  const stamp = dosTime(date);
  const headers: { crc: number; offset: number }[] = [];
  let at = 0;
  const shared = (start: number, crc: number, length: number, name: Uint8Array) => {
    view.setUint16(start, VERSION, true);
    view.setUint16(start + 2, UTF8, true);
    view.setUint32(start + 6, stamp, true);
    view.setUint32(start + 10, crc, true);
    view.setUint32(start + 14, length, true);
    view.setUint32(start + 18, length, true);
    view.setUint16(start + 22, name.length, true);
  };
  entries.forEach(({ data }, index) => {
    const crc = crc32(data);
    headers.push({ crc, offset: at });
    view.setUint32(at, 0x04034b50, true);
    shared(at + 4, crc, data.length, names[index]);
    out.set(names[index], at + LOCAL);
    out.set(data, at + LOCAL + names[index].length);
    at += LOCAL + names[index].length + data.length;
  });
  const start = at;
  entries.forEach(({ data }, index) => {
    view.setUint32(at, 0x02014b50, true);
    view.setUint16(at + 4, VERSION, true);
    shared(at + 6, headers[index].crc, data.length, names[index]);
    view.setUint32(at + 42, headers[index].offset, true);
    out.set(names[index], at + CENTRAL);
    at += CENTRAL + names[index].length;
  });
  view.setUint32(at, 0x06054b50, true);
  view.setUint16(at + 8, entries.length, true);
  view.setUint16(at + 10, entries.length, true);
  view.setUint32(at + 12, at - start, true);
  view.setUint32(at + 16, start, true);
  return out;
}
