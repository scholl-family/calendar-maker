// A JPEG-style "Exif\0\0" block: IFD0 with Make, Model, DateTime and an Exif IFD holding DateTimeOriginal.
export function exifBlock({ le = true, make = 'Apple', model = 'iPhone 15', modified = '2025:07:01 10:00:00', original = '2025:06:14 09:30:00' } = {}) {
  const b = [];
  const u16 = (v) => (le ? [v & 255, v >> 8] : [v >> 8, v & 255]);
  const u32 = (v) => (le ? [v & 255, (v >> 8) & 255, (v >> 16) & 255, v >>> 24] : [v >>> 24, (v >> 16) & 255, (v >> 8) & 255, v & 255]);
  const ascii = (s) => [...s].map((c) => c.charCodeAt(0)).concat(0);
  const data = [ascii(make), ascii(model), ascii(modified), ascii(original)];
  const ifd0 = 8;
  const exifIfd = ifd0 + 2 + 4 * 12 + 4;
  let at = exifIfd + 2 + 12 + 4;
  const offs = data.map((d) => { const o = at; at += d.length; return o; });
  const entry = (tag, type, cnt, val) => [...u16(tag), ...u16(type), ...u32(cnt), ...u32(val)];
  b.push(...(le ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(ifd0));
  b.push(...u16(4), ...entry(0x010f, 2, data[0].length, offs[0]), ...entry(0x0110, 2, data[1].length, offs[1]),
    ...entry(0x0132, 2, data[2].length, offs[2]), ...entry(0x8769, 4, 1, exifIfd), ...u32(0));
  b.push(...u16(1), ...entry(0x9003, 2, data[3].length, offs[3]), ...u32(0));
  for (const d of data) b.push(...d);
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 0, ...ascii('Exif'), 0, ...b]);
}
