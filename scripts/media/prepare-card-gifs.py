"""Build one looping GIF per card movie for browsers unable to play H.264.

Run after prepare-seek-index.py. No intermediate movies or palettes on disk.
The large player always uses the original MP4 and its native time scale.
"""
import argparse
import json
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / "images/research"


def settings(name):
    # Keep the existing source frame sampling when speeding up workflows.
    # GIF delays are in centiseconds, so the output cadence can be fractional.
    if name.startswith(("plate_", "cylinder_", "bracket_", "fiber100_")):
        return 720, 40 / 1.8, 2
    if name.startswith("battery_"):
        return 640, 16, 1.6  # keep every frame of the 10 Hz field data
    if name.startswith("convlstm_"):
        return 720, 40 / 1.6, 2
    if name.startswith("burgers_shock_"):
        return 640, 20, 1.5
    if name.startswith("burgers_"):
        return 720, 40 / 1.5, 2
    if name.startswith("llm_"):
        return 800, 40 / 1.5, 2
    raise ValueError("No card rate for " + name)


def frame_delays(data):
    """Locate frame delays by parsing blocks (never scan compressed pixels)."""
    if data[:6] != b"GIF89a" or b"NETSCAPE2.0\x03\x01\0\0\0" not in data[:1024]:
        raise ValueError("Missing infinite loop")
    i = 13 + (3 * (2 << (data[10] & 7)) if data[10] & 128 else 0)
    while data[i] != 59:
        if data[i] == 33:
            if data[i + 1] == 249:
                yield i + 4
            i += 2
        elif data[i] == 44:
            flags = data[i + 9]
            i += 11 + (3 * (2 << (flags & 7)) if flags & 128 else 0)
        else:
            raise ValueError("Invalid GIF block")
        while data[i]:
            i += 1 + data[i]
        i += 1


def encode(ffmpeg, src, duration, width, fps, speed):
    ff = [ffmpeg, "-nostdin", "-v", "error", "-threads", "2", "-i", str(src)]
    scale = f"scale={width}:-1:flags=lanczos"
    # Two passes keep memory bounded regardless of the duration. Stable palette
    # and no dithering prevent still labels from flickering between frames.
    palette = subprocess.check_output([
        *ff, "-filter_threads", "1", "-vf", f"fps=2,{scale},palettegen",
        "-frames:v", "1", "-c:v", "png", "-f", "image2pipe", "-"
    ])
    filters = (f"[0:v]fps={fps*10}/{round(speed*10)},{scale},settb=1/100,"
               f"setpts=round(N*100/{fps})[v];"
               "[v][1:v]paletteuse=dither=none:diff_mode=rectangle")
    data = bytearray(subprocess.check_output([
        *ff, "-i", "pipe:0", "-filter_complex_threads", "1", "-filter_complex", filters,
        "-enc_time_base", "1:100", "-fps_mode", "passthrough", "-loop", "0", "-f", "gif", "-"
    ], input=palette))
    delays = list(frame_delays(data))
    if abs(len(delays) - duration * fps / speed) > 1:
        raise ValueError(f"Unexpected frame count for {src}")
    return retime(data, delays, duration, speed)


def retime(data, delays, duration, speed):
    # GIF stores centiseconds. Round absolute endpoints to prevent clock drift.
    end = round(duration * 100 / speed)
    previous = 0
    for k, offset in enumerate(delays, 1):
        now = round(k * end / len(delays))
        struct.pack_into("<H", data, offset, now - previous)
        previous = now
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("stems", nargs="*")
    args = parser.parse_args()
    for src in sorted(MEDIA.glob("*.seek.mp4")):
        name = src.name.removesuffix(".seek.mp4")
        if args.stems and name not in args.stems:
            continue
        index = json.loads((ROOT / "assets/seek-previews" / (name + ".json")).read_bytes())
        if index["size"] != src.stat().st_size:
            raise ValueError("Update seek index first")
        target = MEDIA / (name + ".card.gif")
        width, fps, speed = settings(name)
        duration = index["duration"]
        data = target.read_bytes() if args.check else encode(args.ffmpeg, src, duration, width, fps, speed)
        delays = [struct.unpack_from("<H", data, i)[0] for i in frame_delays(data)]
        w, h = struct.unpack_from("<HH", data, 6)
        if (w != width or sum(delays) != round(duration * 100 / speed) or
                min(delays) < int(100 / fps) or abs(len(delays) - duration * fps / speed) > 1):
            raise ValueError("Incorrect preview timing or dimensions: " + name)
        if not args.check:
            target.write_bytes(data)
        print(f"{name} {w}x{h} {len(delays)} frames {sum(delays)/100:.2f}s "
              f"{speed}x {len(data)/1048576:.2f} MiB", flush=True)


if __name__ == "__main__":
    main()
