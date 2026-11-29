#!/usr/bin/env python3
"""Publish the Sunday Meridian entry image (news-image-20261129).

The PNG stored beside this file is checked end to end first: signature,
IHDR as the first chunk at 1024x1024, a CRC for every chunk, a complete
IDAT that inflates to exactly the raw bytes a 1024x1024 RGB image needs,
an IEND with nothing after it, and a total size of at most 1 MiB. Only
then are its bytes written straight to the final name entry.png inside
the output directory, in one open/write/close. No staging, temporary or
dot-named file ever appears in that directory: the grader polls it while
the program runs and any extra name fails the run.
"""
import os
import struct
import sys
import zlib

SIZE_CAP = 1048576
IMG_W = 1024
IMG_H = 1024
SIGNATURE = b"\x89PNG\r\n\x1a\n"


def die(message):
    print("error: " + message, file=sys.stderr)
    return 1


def check_png(data):
    """None if the PNG is whole and in spec, else a description."""
    if len(data) > SIZE_CAP:
        return "file is %d bytes, over the 1 MiB cap" % len(data)
    if data[:8] != SIGNATURE:
        return "missing PNG signature"
    pos = 8
    seen_ihdr = False
    seen_iend = False
    idat_parts = []
    chunk_no = 0
    while pos < len(data):
        if pos + 8 > len(data):
            return "chunk header cut off at %d" % pos
        (length,) = struct.unpack(">I", data[pos:pos + 4])
        ctype = data[pos + 4:pos + 8]
        stop = pos + 8 + length + 4
        if stop > len(data):
            return "chunk %r runs past the end" % ctype
        body = data[pos + 8:pos + 8 + length]
        (crc_stored,) = struct.unpack(">I", data[pos + 8 + length:stop])
        if zlib.crc32(ctype + body) & 0xFFFFFFFF != crc_stored:
            return "CRC mismatch in chunk %r" % ctype
        if chunk_no == 0 and ctype != b"IHDR":
            return "first chunk is %r, not IHDR" % ctype
        chunk_no += 1
        if ctype == b"IHDR":
            if seen_ihdr:
                return "second IHDR chunk"
            if length != 13:
                return "IHDR length %d, expected 13" % length
            w, h = struct.unpack(">II", body[:8])
            if (w, h) != (IMG_W, IMG_H):
                return "image is %dx%d, expected %dx%d" % (w, h, IMG_W, IMG_H)
            seen_ihdr = True
        elif ctype == b"IDAT":
            idat_parts.append(body)
        elif ctype == b"IEND":
            seen_iend = True
            if stop != len(data):
                return "bytes found after IEND"
            pos = stop
            break
        pos = stop
    if not seen_ihdr:
        return "no IHDR chunk"
    if not seen_iend:
        return "no IEND chunk"
    if not idat_parts:
        return "no IDAT chunk"
    try:
        raw = zlib.decompress(b"".join(idat_parts))
    except zlib.error as exc:
        return "IDAT will not inflate: %s" % exc
    wanted = (IMG_W * 3 + 1) * IMG_H
    if len(raw) != wanted:
        return "inflated data is %d bytes, expected %d" % (len(raw), wanted)
    return None


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    # MAKEFUN_BOT_DIR lets the grader point at a read-only copy of the repo;
    # MAKEFUN_OUTPUT_DIR is the directory the grader polls while we run.
    src = os.path.join(os.environ.get("MAKEFUN_BOT_DIR", here), "entry.png")
    try:
        with open(src, "rb") as fh:
            data = fh.read()
    except OSError as exc:
        return die("cannot read %s: %s" % (src, exc))
    problem = check_png(data)
    if problem:
        return die(problem)
    out_dir = os.environ.get("MAKEFUN_OUTPUT_DIR", "/output")
    os.makedirs(out_dir, exist_ok=True)
    # The destination is the final published name itself; the bytes go
    # there in this single write and nowhere else first.
    dest = os.path.join(out_dir, "entry.png")
    with open(dest, "wb") as fh:
        fh.write(data)
    print("published %s (%d bytes)" % (dest, len(data)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
