"""Index video-only reader MP4s and pack a small, original-quality opening.

Run python scripts/media/prepare-seek-index.py --previews [--ffmpeg PATH] [--ffprobe PATH] [stem ...].
Regenerate the index and thumbnail sheet whenever a .seek.mp4 rendition changes.
"""
import argparse
from base64 import b64decode, b64encode
from fractions import Fraction
import json
import math
from pathlib import Path
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / "images" / "research"
OUTPUT = ROOT / "assets" / "seek-previews"


def boxes(data):
    """Yield box type, start, payload start and exclusive end in file order."""
    start = 0
    while start < len(data):
        size, tag = struct.unpack_from(">I4s", data, start)
        header = 8
        if size == 1:
            size, = struct.unpack_from(">Q", data, start + 8)
            header = 16
        elif size == 0:
            size = len(data) - start
        if size < header or start + size > len(data):
            raise ValueError(f"Invalid MP4 box {tag!r} at {start}")
        yield tag, start, start + header, start + size
        start += size


def probe(tool, source, data=None):
    info = json.loads(subprocess.check_output([
        tool, "-v", "error", "-of", "json", "-show_entries",
        "stream=codec_tag_string,time_base,start_pts,duration_ts,width,height:packet=pts,dts,pos,size,flags",
        str(source),
    ], input=data))
    stream, = info["streams"]
    if stream["codec_tag_string"] != "avc1" or stream["start_pts"] != 0:
        raise ValueError("Expected one zero-based avc1 video track")
    return stream, info["packets"]


def encode(data):
    return b64encode(data).decode("ascii")


def save_index(dest, index, original):
    """The first few GOPs can play while a cold CDN fetches the larger MP4."""
    if len(original) != index["size"]:
        raise ValueError(f"{dest.stem}: stale seek index")
    if index["duration"] >= 30:
        segments = index["segments"]
        seconds = min(9, 3 + math.ceil(len(original) / (16 * 1024**2)))
        stop = next(i for i, row in enumerate(segments) if row[0] >= seconds)
        opening = bytearray()
        for i, (_, offset, header) in enumerate(segments[:stop]):
            opening.extend(b64decode(header))
            opening.extend(original[offset:segments[i + 1][1]])
        dest.with_suffix(".m4s").write_bytes(opening)
        index["opening"] = stop
    dest.write_text(json.dumps(index, separators=(",", ":")), encoding="ascii")


def preview(source, dest, duration, stream, ffmpeg):
    # Keep this sampling grid in sync with loadSheet in motion.js.
    step = 2 if duration > 150 else 1 if duration >= 20 else 0.25
    frames = math.ceil(duration / step)
    height = 2 * math.floor(160 * stream["height"] / stream["width"] + 0.5)
    filters = (f"fps=fps={1/step}:start_time=0:round=up:eof_action=pass,trim=end_frame={frames},"
               f"scale=320:{height}:flags=lanczos,setsar=1,format=yuv420p,"
               f"tile=10x{math.ceil(frames/10)}:nb_frames={frames}:color=white")
    data = subprocess.check_output([
        ffmpeg, "-nostdin", "-v", "error", "-threads", "4", "-filter_threads", "2",
        "-i", str(source), "-vf", filters, "-frames:v", "1", "-c:v", "libwebp",
        "-compression_level", "4", "-quality", "65", "-f", "image2pipe", "pipe:1",
    ])
    if data[8:12] != b"WEBP":
        raise ValueError("Invalid WebP thumbnail sheet")
    dest.write_bytes(data)


def build(source, args):
    name = source.name.removesuffix(".seek.mp4")
    original = memoryview(source.read_bytes())
    (_, _, offset, end), = (box for box in boxes(original) if box[0] == b"mdat")
    stream, packets = probe(args.ffprobe, source)
    clock = Fraction(stream["time_base"])
    duration = float(clock * stream["duration_ts"])
    keys = {int(p["pos"]): float(p["pts"] * clock) for p in packets if "K" in p["flags"]}
    # delay_moov lets FFmpeg retain the edit compensating for B-frame reorder.
    # Each moof uses offsets relative to itself and can be appended independently.
    fragment = subprocess.check_output([
        args.ffmpeg, "-nostdin", "-v", "error", "-i", str(source), "-map", "0:v:0",
        "-c:v", "copy", "-video_track_timescale", str(clock.denominator),
        "-use_editlist", "1", "-movflags", "+frag_keyframe+delay_moov+default_base_moof+skip_trailer",
        "-f", "mp4", "pipe:1",
    ])
    view = memoryview(fragment)
    parts = iter(boxes(view))
    ftyp, moov = next(parts), next(parts)
    if ftyp[0] != b"ftyp" or moov[0] != b"moov":
        raise ValueError(f"{name}: missing initialization boxes")
    init = fragment[:moov[3]]
    avcc = init.index(b"avcC") + 4
    if init[avcc] != 1:
        raise ValueError(f"{name}: invalid AVC decoder configuration")
    codec = init[avcc+1:avcc+4].hex().upper()
    segments = []
    for tag, start, _, _ in parts:
        mdat, _, payload, stop = next(parts)
        if tag != b"moof" or mdat != b"mdat" or offset not in keys:
            raise ValueError(f"{name}: fragment does not start on a keyframe at byte {offset}")
        following = offset + stop - payload
        if view[payload:stop] != original[offset:following]:
            raise ValueError(f"{name}: media payload changed at byte {offset}")
        segments.append([keys[offset], offset, encode(view[start:payload])])
        offset = following
    if offset != end or len(segments) != len(keys) or segments[0][0] != 0:
        raise ValueError(f"{name}: incomplete sample coverage")
    # Check timestamps explicitly, including variable frame rates and B-frames.
    track, muxed = probe(args.ffprobe, "pipe:0", fragment)
    if track["time_base"] != stream["time_base"] or len(muxed) != len(packets):
        raise ValueError(f"{name}: time base or frame count changed")
    for i, (before, after) in enumerate(zip(packets, muxed)):
        if any(before[k] != after[k] for k in ("pts", "dts", "size", "flags")):
            raise ValueError(f"{name}: sample {i} changed")
    index = {"mime": f'video/mp4; codecs="avc1.{codec}"', "duration": duration,
             "size": len(original), "init": encode(init), "segments": segments, "end": end}
    dest = OUTPUT / (name + ".json")
    save_index(dest, index, original)
    if args.previews:
        preview(source, dest.with_suffix(".webp"), duration, stream, args.ffmpeg)
    print(name, len(segments), "segments", len(packets), "frames", dest.stat().st_size, "bytes", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--ffprobe", default="ffprobe")
    parser.add_argument("--previews", action="store_true", help="Rebuild timeline thumbnail sheets too")
    parser.add_argument("--openings-only", action="store_true", help="Use matching existing indices without remuxing")
    parser.add_argument("names", nargs="*")
    args = parser.parse_args()
    files = {p.name.removesuffix(".seek.mp4"): p for p in sorted(MEDIA.glob("*.seek.mp4"))}
    for name in args.names or files:
        if name not in files:
            parser.error(f"Unknown movie name {name!r}")
        if args.openings_only:
            dest = OUTPUT / (name + ".json")
            index = json.loads(dest.read_text(encoding="ascii"))
            if index["duration"] >= 30:
                save_index(dest, index, memoryview(files[name].read_bytes()))
        else:
            build(files[name], args)
