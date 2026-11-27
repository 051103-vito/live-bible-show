// Moves the "moov" index of an MP4 to the front of the file, without re-encoding.
// A video whose index is at the end cannot start until the player has found it; with the index first it starts at once.
const fs = require('fs');
const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

function atomsOf(fd, start, end) {
  const out = [], hdr = Buffer.alloc(16); let pos = start;
  while (pos + 8 <= end) {
    fs.readSync(fd, hdr, 0, 16, pos); let len = hdr.readUInt32BE(0), hs = 8; const type = hdr.toString('latin1', 4, 8);
    if (len === 1) { len = Number(hdr.readBigUInt64BE(8)); hs = 16; } else if (len === 0) len = end - pos;
    if (len < hs || pos + len > end) break;
    out.push({ type, pos, len, hs }); pos += len;
  }
  return out;
}
// add `shift` to every chunk offset (stco / co64) inside a moov buffer; returns false if a 32-bit offset would overflow
function patchOffsets(buf, start, end, shift) {
  let pos = start;
  while (pos + 8 <= end) {
    let len = buf.readUInt32BE(pos), hs = 8; const type = buf.toString('latin1', pos + 4, pos + 8);
    if (len === 1) { len = Number(buf.readBigUInt64BE(pos + 8)); hs = 16; } else if (len === 0) len = end - pos;
    if (len < hs || pos + len > end) return true;
    if (CONTAINERS.has(type)) { if (!patchOffsets(buf, pos + hs, pos + len, shift)) return false; }
    else if (type === 'stco') { const n = buf.readUInt32BE(pos + hs + 4); for (let i = 0; i < n; i++) { const o = pos + hs + 8 + i * 4, v = buf.readUInt32BE(o) + shift; if (v > 0xffffffff) return false; buf.writeUInt32BE(v, o); } }
    else if (type === 'co64') { const n = buf.readUInt32BE(pos + hs + 4); for (let i = 0; i < n; i++) { const o = pos + hs + 8 + i * 8; buf.writeBigUInt64BE(buf.readBigUInt64BE(o) + BigInt(shift), o); } }
    pos += len;
  }
  return true;
}
function copyRange(inFd, outFd, start, len) {
  const buf = Buffer.alloc(4 * 1024 * 1024); let done = 0;
  while (done < len) { const n = fs.readSync(inFd, buf, 0, Math.min(buf.length, len - done), start + done); if (!n) break; fs.writeSync(outFd, buf, 0, n); done += n; }
}
// Returns { changed: true } when the index was moved, { changed: false } when the file was copied as it was.
function convert(src, dest) {
  const inFd = fs.openSync(src, 'r'); let outFd = null;
  try {
    const size = fs.fstatSync(inFd).size, atoms = atomsOf(inFd, 0, size);
    const ftyp = atoms.find((a) => a.type === 'ftyp'), moov = atoms.find((a) => a.type === 'moov'), mdat = atoms.find((a) => a.type === 'mdat');
    if (!ftyp || !moov || !mdat || moov.pos < mdat.pos || ftyp.pos !== 0) { fs.copyFileSync(src, dest); return { changed: false }; }
    const mbuf = Buffer.alloc(moov.len); fs.readSync(inFd, mbuf, 0, moov.len, moov.pos);
    if (!patchOffsets(mbuf, moov.hs, moov.len, moov.len)) { fs.copyFileSync(src, dest); return { changed: false }; }
    outFd = fs.openSync(dest, 'w');
    copyRange(inFd, outFd, 0, ftyp.len); fs.writeSync(outFd, mbuf);
    atoms.filter((a) => a !== ftyp && a !== moov).forEach((a) => copyRange(inFd, outFd, a.pos, a.len));
    return { changed: true };
  } finally { fs.closeSync(inFd); if (outFd !== null) fs.closeSync(outFd); }
}
module.exports = { convert, atomsOf };
