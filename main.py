#!/usr/bin/env python3
"""The Sunday Meridian — entrypoint.

Reads the rendered sheet (entry.png, produced by gen.js) that sits next
to this file, checks it end to end, then publishes exactly those bytes
as ``entry.png`` inside the output directory.

Standard library only. No network, no clock, no randomness: the output
is a byte-for-byte copy of the validated source image.

Usage:  python3 -P -s main.py [OUTPUT_DIR]
If OUTPUT_DIR is missing, the OUTPUT_DIR / MAKEFUN_OUTPUT_DIR
environment variables are tried, then ./output.
"""

import binascii
import os
import struct
import sys
import zlib

EXPECTED_WIDTH = 1024
EXPECTED_HEIGHT = 1024
MAX_BYTES = 1 * 1024 * 1024
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


class SheetError(Exception):
    """Raised when the source sheet fails any structural check."""


class PngInspector:
    """Walks a PNG blob chunk by chunk and proves it is well formed."""

    def __init__(self, blob):
        self.blob = blob
        self.cursor = 0
        self.seen_ihdr = False
        self.seen_iend = False
        self.idat_parts = []
        self.width = None
        self.height = None

    def _take(self, count):
        piece = self.blob[self.cursor:self.cursor + count]
        if len(piece) != count:
            raise SheetError("truncated file at offset %d" % self.cursor)
        self.cursor += count
        return piece

    def _check_magic(self):
        if self._take(8) != PNG_MAGIC:
            raise SheetError("bad PNG signature")

    def _walk_chunks(self):
        first = True
        while True:
            if self.cursor >= len(self.blob):
                raise SheetError("missing IEND chunk")
            raw_len = self._take(4)
            (length,) = struct.unpack(">I", raw_len)
            kind = self._take(4)
            payload = self._take(length)
            stored_crc, = struct.unpack(">I", self._take(4))
            actual_crc = binascii.crc32(kind + payload) & 0xFFFFFFFF
            if stored_crc != actual_crc:
                raise SheetError("CRC mismatch in %r chunk" % kind.decode("ascii", "replace"))
            if first and kind != b"IHDR":
                raise SheetError("first chunk is %r, expected IHDR" % kind.decode("ascii", "replace"))
            first = False
            self._handle(kind, payload)
            if kind == b"IEND":
                self.seen_iend = True
                break

    def _handle(self, kind, payload):
        if kind == b"IHDR":
            self.seen_ihdr = True
            if len(payload) != 13:
                raise SheetError("IHDR is %d bytes, expected 13" % len(payload))
            width, height, depth, colour = struct.unpack(">IIBB", payload[:10])
            if (width, height) != (EXPECTED_WIDTH, EXPECTED_HEIGHT):
                raise SheetError("sheet is %dx%d, expected %dx%d"
                                 % (width, height, EXPECTED_WIDTH, EXPECTED_HEIGHT))
            if depth != 8 or colour != 2:
                raise SheetError("expected 8-bit truecolour, got depth %d colour %d"
                                 % (depth, colour))
            self.width, self.height = width, height
        elif kind == b"IDAT":
            self.idat_parts.append(payload)
        elif kind == b"IEND":
            if len(payload) != 0:
                raise SheetError("IEND carries payload")
        elif kind == b"PLTE":
            raise SheetError("truecolour sheet must not carry PLTE")

    def _check_pixels(self):
        if not self.idat_parts:
            raise SheetError("no IDAT data")
        decoder = zlib.decompressobj()
        raw = decoder.decompress(b"".join(self.idat_parts))
        if not decoder.eof:
            raise SheetError("IDAT stream ends before the zlib terminator")
        if decoder.unused_data:
            raise SheetError("IDAT carries %d bytes past the zlib stream"
                             % len(decoder.unused_data))
        stride = self.width * 3
        expected = self.height * (stride + 1)
        if len(raw) != expected:
            raise SheetError("decompressed image is %d bytes, expected %d"
                             % (len(raw), expected))
        for row in range(self.height):
            if raw[row * (stride + 1)] != 0:
                raise SheetError("row %d uses filter %d, expected filter 0"
                                 % (row, raw[row * (stride + 1)]))

    def validate(self):
        if len(self.blob) > MAX_BYTES:
            raise SheetError("sheet is %d bytes, over the 1 MiB cap" % len(self.blob))
        self._check_magic()
        self._walk_chunks()
        if not self.seen_ihdr or not self.seen_iend:
            raise SheetError("incomplete chunk walk")
        if self.cursor != len(self.blob):
            raise SheetError("%d trailing bytes after IEND" % (len(self.blob) - self.cursor))
        self._check_pixels()
        return self.width, self.height


def locate_source():
    here = os.path.dirname(os.path.abspath(__file__))
    candidate = os.path.join(here, "entry.png")
    if not os.path.isfile(candidate):
        raise SheetError("entry.png not found next to main.py")
    with open(candidate, "rb") as handle:
        return handle.read()


def resolve_output_dir(argv):
    if len(argv) > 1:
        return argv[1]
    for key in ("OUTPUT_DIR", "MAKEFUN_OUTPUT_DIR"):
        value = os.environ.get(key)
        if value:
            return value
    return os.path.join(os.getcwd(), "output")


def publish(blob, out_dir):
    """Write the validated bytes as entry.png — one open, one write."""
    os.makedirs(out_dir, exist_ok=True)
    destination = os.path.join(out_dir, "entry.png")
    with open(destination, "wb") as handle:
        handle.write(blob)
    return destination


def main(argv):
    try:
        blob = locate_source()
        width, height = PngInspector(blob).validate()
        destination = publish(blob, resolve_output_dir(argv))
    except SheetError as problem:
        print("main.py: rejected: %s" % problem, file=sys.stderr)
        return 1
    except OSError as problem:
        print("main.py: io error: %s" % problem, file=sys.stderr)
        return 1
    print("main.py: ok %dx%d %d bytes -> %s" % (width, height, len(blob), destination))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
