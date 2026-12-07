"""Gameplay + caption strip + warnings/notes + sounds -> final video.
Usage: compose_full.py <base.mov> <strip dir> <out.mp4> [from to]   (from/to in output seconds, for tests)
PREVIEW_SCALE=0.5 (env) = quick preview: strip rendered with render_strip.mjs <dir> 0.5, output 540p 30 fps, fast encode"""
import json, os, subprocess, sys
import numpy as np
base, sdir, out = sys.argv[1:4]
sdir = os.path.abspath(sdir)  # ffmpeg reads the concat list relative to its own folder
lo, hi = (float(sys.argv[4]), float(sys.argv[5])) if len(sys.argv) > 5 else (0, None)
d = json.load(open(os.environ.get("EPISODE", r"D:\yutub\remotion\src\episode.json"), encoding="utf-8"))
total = d["duration"]; hi = hi or total
S = float(os.environ.get("PREVIEW_SCALE", 1))
sc = f"scale=iw*{S}:ih*{S}," if S != 1 else ""  # full-frame inputs shrink to the preview size
SFX, SR = r"D:\yutub\sfx", 48000
tmp = os.path.join(sdir, "work"); os.makedirs(tmp, exist_ok=True)
mix = np.zeros((int((hi - lo) * SR) + SR * 8, 2), np.float32)
for s in d["sfx"]:
    if not lo <= s["t"] < hi: continue
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(SFX, s["file"]), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], stdout=subprocess.PIPE, check=True).stdout
    a = np.frombuffer(r, np.float32).reshape(-1, 2); i = int((s["t"] - lo) * SR)
    n = min(len(a), len(mix) - i); mix[i:i + n] += a[:n] * s["vol"]
sfxwav = os.path.join(tmp, "sfx.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-", "-c:a", "pcm_s16le", sfxwav],
               input=mix[:int((hi - lo) * SR)].tobytes(), check=True)
lst = os.path.join(tmp, "strip.txt")
open(lst, "w").write("".join(f"file '{os.path.join(sdir, f)}'\n".replace("\\", "/") for f in sorted(os.listdir(sdir)) if f.startswith("s") and f.endswith(".mov") and "_tmp" not in f))
seek = ["-ss", f"{lo}"] if lo else []
inp = [*seek, "-t", f"{hi - lo}", "-i", base, *seek, "-t", f"{hi - lo}", "-f", "concat", "-safe", "0", "-i", lst, "-i", sfxwav]
W = 5.0
pieces = [(t, 0.0, W) for t in d["warns"]]; at = W
for n in d["notes"]:
    pieces.append((n["t"], at, n["dur"])); at += n["dur"]
pieces = [(t - lo, a, dur) for t, a, dur in pieces if lo <= t and t + dur <= hi]
# the game is very dark: lift the midtones, keep the blacks (user, 2026-12-05)
F = f"[0:v]{sc}{'fps=30,' if S != 1 else ''}curves=all='0/0 0.05/0.08 0.2/0.38 0.5/0.72 1/1',eq=saturation=1.15[g];[1:v]format=yuva420p[st];[g][st]overlay={round(210 * S)}:{round(680 * S)}:eof_action=pass:format=yuv420[v0]"
for i, (t, a, dur) in enumerate(pieces):
    inp += ["-itsoffset", f"{t:.4f}", "-ss", f"{a:.4f}", "-t", f"{dur - 0.01:.4f}", "-i", os.path.join(sdir, "top.mov")]
    F += f";[{i + 3}:v]format=yuva420p[p{i}];[v{i}][p{i}]overlay=0:0:eof_action=pass:format=yuv420:enable='between(t,{t:.4f},{t + dur:.4f})'[v{i + 1}]"
# a note that stays from its time to the end (Part 7: "my mic's kinda broken, sorry" at the top right), from a still PNG
n = len(pieces)
if d.get("badge") and d["badge"]["t"] < hi:
    bt = max(0.0, d["badge"]["t"] - lo)
    inp += ["-loop", "1", "-framerate", "60", "-t", f"{hi - lo}", "-i", d["badge"]["file"]]
    F += f";[{n + 3}:v]{sc}format=rgba,fade=in:st={bt:.3f}:d=0.4:alpha=1[bd];[v{n}][bd]overlay=0:0:format=yuv420:enable='gte(t,{bt:.3f})'[v{n + 1}]"
    n += 1
# full-frame clips laid over the gameplay at an output time (Part 8: a face drawn on Barrel-san)
for ov in d.get("overlays", []):
    if not lo <= ov["t"] < hi: continue
    inp += ["-itsoffset", f"{ov['t'] - lo:.4f}", "-i", ov["file"]]
    F += f";[{n + 3}:v]{sc}format=yuva420p[o{n}];[v{n}][o{n}]overlay=0:0:eof_action=pass:format=yuv420[v{n + 1}]"
    n += 1
F += (";[0:a]volume=13dB,alimiter=limit=0.84:attack=3:release=80:level=disabled[g];[g][2:a]amix=inputs=2:normalize=0:duration=first,"
      "alimiter=limit=0.84:attack=3:release=80:level=disabled[a]")
fs = os.path.join(tmp, "graph.txt"); open(fs, "w").write(F)
ENC = (["-c:v", "h264_nvenc", "-preset", "p6", "-tune", "hq", "-rc", "vbr", "-cq", "20", "-b:v", "0", "-maxrate", "26M", "-bufsize", "52M",
        "-g", "60", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-c:a", "aac", "-b:a", "256k"]
       if S == 1 else ["-c:v", "h264_nvenc", "-preset", "p1", "-cq", "26", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k"])
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "warning", "-stats", "-y", *inp, "-/filter_complex", fs, "-map", f"[v{n}]", "-map", "[a]",
                *ENC, "-movflags", "+faststart", out], check=True)
print("wrote", out)
