"""Legacy conversion from an author's local GIF to a silent MP4.

Usage: python scripts/media/prepare-reader-motion.py [--ffmpeg ...] [--ffprobe ...] [name ...]
Provide the local GIF first. The 13 previously published GIFs are available in the Git tree at a0883fa.
Run prepare-seek-index.py --previews after updating a movie.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from fractions import Fraction
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / "images" / "research"
NAMES = (
    "battery_concentration", "battery_von_mises",
    "burgers_shock_motion", "burgers_shock_trajectory",
    "convlstm_concentration_comsol_workflow", "convlstm_stress_workflow_web",
    "burgers_standard_pinn_prediction", "burgers_artificial_viscosity_pinn_prediction",
    "llm_finetuning_workflow",
)


def encode(name, args):
    if name not in NAMES:
        raise ValueError(f"Unexpected figure name {name}")
    src = MEDIA / (name + ".gif")
    dst = MEDIA / (name + ".seek.mp4")
    def probe(path):
        return json.loads(subprocess.check_output([
            args.ffprobe, "-v", "error", "-of", "json", "-select_streams", "v:0",
            "-show_entries", "packet=pts,duration,flags:stream=width,height,time_base", str(path)
        ]))
    source = probe(src)
    clock = Fraction(source["streams"][0]["time_base"])
    rate = 10 if name.startswith("battery_") else 50
    assert all((clock * rate * x["duration"]).denominator == 1 for x in source["packets"])
    duration = sum(x["duration"] for x in source["packets"]) * clock
    with tempfile.TemporaryDirectory(dir=MEDIA) as work:
        path = Path(work) / "clip.mp4"
        subprocess.run([
            args.ffmpeg, "-nostdin", "-v", "error", "-threads", "2", "-filter_threads", "1",
            "-ignore_loop", "1", "-i", str(src), "-an", "-vf",
            f"fps={rate},scale=iw:ih:out_color_matrix=bt709:flags=bicubic+accurate_rnd,format=yuv420p",
            "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
            "-c:v", "libx264", "-threads", "4", "-crf", "16", "-preset", "fast",
            "-g", str(rate), "-movflags", "+faststart", str(path)
        ], check=True)
        result = probe(path)
        info = result["streams"][0]
        assert all(info[k] == source["streams"][0][k] for k in ("width", "height"))
        tick = Fraction(info["time_base"])
        frames = sorted(result["packets"], key=lambda p: p["pts"])
        assert len(frames) == duration * rate, (name, len(frames), duration * rate)
        keyframe = -rate
        for i, frame in enumerate(frames):
            assert frame["pts"] * tick * rate == i and frame["duration"] * tick * rate == 1
            if "K" in frame["flags"]:
                keyframe = i
            assert i - keyframe < rate
        path.replace(dst)
    print(name, float(duration), "s", len(frames), "frames", dst.stat().st_size, "bytes", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--ffprobe", default="ffprobe")
    parser.add_argument("names", nargs="*")
    args = parser.parse_args()
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(lambda item: encode(item, args), args.names or NAMES))
